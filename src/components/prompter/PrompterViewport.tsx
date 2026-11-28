import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { resolveFontFamily } from '@/theme/tokens';
import { ReadingSettings, ScriptToken } from '@/types';
import { selectionTap } from '@/utils/haptics';

interface PrompterViewportProps {
  tokens: ScriptToken[];
  currentWordIndex: number;
  reading: ReadingSettings;
  overlayMode?: boolean;
  onSelectWord: (wordIndex: number) => void;
}

interface ParagraphGroup {
  paragraphIndex: number;
  tokens: ScriptToken[];
}

export function PrompterViewport({
  tokens,
  currentWordIndex,
  reading,
  overlayMode = false,
  onSelectWord,
}: PrompterViewportProps) {
  const scrollRef = useRef<ScrollView | null>(null);
  const [viewportHeight, setViewportHeight] = useState(400);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const paragraphYRef = useRef<Record<number, number>>({});
  const wordYInParagraphRef = useRef<Record<number, number>>({});
  const lastScrollTargetRef = useRef<number>(-1);
  const userDraggingRef = useRef(false);

  // Keep the active reading line near the top so upcoming words remain clearly visible below
  // and the speaker's eyes stay close to the top camera lens.
  const effectiveFocusRatio = overlayMode
    ? Math.min(reading.focusLinePosition, 0.18)
    : Math.min(Math.max(reading.focusLinePosition, 0.12), 0.5);

  // If user still has old persisted 0.42 default, anchor near top (0.20) in fullscreen too
  const normalizedFocusRatio =
    Math.abs(effectiveFocusRatio - 0.42) < 0.005 ? 0.2 : effectiveFocusRatio;

  const anchorY = Math.max(
    overlayMode ? 18 : 72,
    Math.round(viewportHeight * normalizedFocusRatio)
  );

  const paragraphs = useMemo<ParagraphGroup[]>(() => {
    const map = new Map<number, ScriptToken[]>();
    for (const tok of tokens) {
      const list = map.get(tok.paragraphIndex);
      if (list) list.push(tok);
      else map.set(tok.paragraphIndex, [tok]);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([paragraphIndex, list]) => ({ paragraphIndex, tokens: list }));
  }, [tokens]);

  const tokenToParagraph = useMemo(() => {
    const map: Record<number, number> = {};
    for (const t of tokens) {
      map[t.index] = t.paragraphIndex;
    }
    return map;
  }, [tokens]);

  const scrollToCurrentWord = useCallback(
    (animated: boolean) => {
      if (userDraggingRef.current) return;
      const pIdx = tokenToParagraph[currentWordIndex];
      if (pIdx === undefined) return;

      const pY = paragraphYRef.current[pIdx];
      const wY = wordYInParagraphRef.current[currentWordIndex];
      if (pY === undefined || wY === undefined) return;

      // The inner width wrapper starts at y = anchorY (due to ScrollView paddingTop: anchorY).
      // So the word's absolute Y in the ScrollView is (anchorY + pY + wY).
      // Scrolling to (pY + wY) places the active word EXACTLY at anchorY (the top guide markers),
      // moving the text UP immediately as each line is spoken while keeping upcoming lines visible below.
      const desiredY = Math.max(0, pY + wY);

      if (Math.abs(desiredY - lastScrollTargetRef.current) >= 4) {
        lastScrollTargetRef.current = desiredY;
        scrollRef.current?.scrollTo({ y: desiredY, animated });
      }
    },
    [anchorY, currentWordIndex, tokenToParagraph]
  );

  useEffect(() => {
    scrollToCurrentWord(true);
  }, [scrollToCurrentWord, layoutVersion]);

  const handleViewportLayout = (e: LayoutChangeEvent) => {
    setViewportHeight(e.nativeEvent.layout.height);
  };

  const fontFamily = resolveFontFamily(reading.fontFamily);
  const lineHeight = Math.round(reading.fontSize * reading.lineHeightMultiplier);

  const mirrorTransforms: ({ scaleX: number } | { scaleY: number })[] = [];
  if (reading.mirrorHorizontal) mirrorTransforms.push({ scaleX: -1 });
  if (reading.mirrorVertical) mirrorTransforms.push({ scaleY: -1 });

  const containerBg = overlayMode
    ? hexToRgba(reading.backgroundColor, reading.overlayOpacity)
    : reading.backgroundColor;

  return (
    <View
      style={[styles.container, { backgroundColor: containerBg }]}
      onLayout={handleViewportLayout}
    >
      {/* Top reading-line focal markers aligned with the active word */}
      <View
        pointerEvents="none"
        style={[
          styles.focusGuideRow,
          { top: anchorY + Math.round(lineHeight * 0.15) },
        ]}
      >
        <View style={[styles.focusMarker, { backgroundColor: reading.highlightColor }]} />
        <View
          style={[
            styles.focusLineHair,
            { backgroundColor: reading.highlightColor },
          ]}
        />
        <View style={[styles.focusMarker, { backgroundColor: reading.highlightColor }]} />
      </View>

      {/* Mirror & vertical inversion apply ONLY to the text surface */}
      <View
        style={[
          styles.mirrorWrapper,
          mirrorTransforms.length > 0 ? { transform: mirrorTransforms } : undefined,
        ]}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => {
            userDraggingRef.current = true;
          }}
          onScrollEndDrag={() => {
            setTimeout(() => {
              userDraggingRef.current = false;
            }, 500);
          }}
          contentContainerStyle={{
            paddingTop: anchorY,
            paddingBottom: Math.max(reading.verticalMargin, viewportHeight * 0.78),
            paddingHorizontal: reading.horizontalMargin,
            alignItems: 'center',
          }}
        >
          <View style={{ width: `${reading.textWidthPercent}%` }}>
            {paragraphs.map((group) => (
              <View
                key={group.paragraphIndex}
                onLayout={(e) => {
                  const y = e.nativeEvent.layout.y;
                  if (paragraphYRef.current[group.paragraphIndex] !== y) {
                    paragraphYRef.current[group.paragraphIndex] = y;
                    if (group.paragraphIndex === 0) {
                      setLayoutVersion((v) => v + 1);
                    }
                  }
                }}
                style={[styles.paragraph, { marginBottom: Math.round(reading.fontSize * 0.72) }]}
              >
                {group.tokens.map((token) => {
                  const isCurrent = token.index === currentWordIndex;
                  const isNext = token.index === currentWordIndex + 1;
                  const isPast = token.index < currentWordIndex;

                  return (
                    <Pressable
                      key={token.index}
                      onPress={() => {
                        selectionTap();
                        onSelectWord(token.index);
                      }}
                      onLayout={(e) => {
                        const y = e.nativeEvent.layout.y;
                        if (wordYInParagraphRef.current[token.index] !== y) {
                          wordYInParagraphRef.current[token.index] = y;
                          if (token.index === currentWordIndex) {
                            setLayoutVersion((v) => v + 1);
                          }
                        }
                      }}
                      style={[
                        styles.wordChip,
                        isCurrent
                          ? {
                              backgroundColor: reading.highlightBgColor,
                              borderRadius: 8,
                            }
                          : undefined,
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: reading.fontSize,
                          lineHeight,
                          fontFamily,
                          fontWeight: isCurrent ? '800' : isNext ? '700' : '500',
                          color: isCurrent ? reading.highlightColor : reading.textColor,
                          opacity: isPast ? 0.28 : isNext ? 1 : 0.92,
                        }}
                      >
                        {token.raw}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(0, 0, 0, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0.15, Math.min(1, alpha))})`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  mirrorWrapper: {
    flex: 1,
  },
  paragraph: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  wordChip: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginRight: 4,
  },
  focusGuideRow: {
    position: 'absolute',
    left: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 5,
  },
  focusMarker: {
    width: 7,
    height: 24,
    borderRadius: 4,
    opacity: 0.9,
  },
  focusLineHair: {
    flex: 1,
    height: 1,
    marginHorizontal: 6,
    opacity: 0.16,
  },
});
