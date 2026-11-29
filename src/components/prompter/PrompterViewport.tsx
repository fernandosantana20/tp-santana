import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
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
  /** True when recording with front camera in portrait: anchors reading line as close to the top lens as possible. */
  frontCameraTopAnchor?: boolean;
  /** Called when the user taps the viewport background (used to toggle clean HUD visibility). */
  onBackgroundPress?: () => void;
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
  frontCameraTopAnchor = false,
  onBackgroundPress,
  onSelectWord,
}: PrompterViewportProps) {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isLandscape = winWidth > winHeight;

  const scrollRef = useRef<ScrollView | null>(null);
  const [viewportHeight, setViewportHeight] = useState(400);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const paragraphYRef = useRef<Record<number, number>>({});
  const wordYInParagraphRef = useRef<Record<number, number>>({});
  const lastScrollTargetRef = useRef<number>(-1);
  const userDraggingRef = useRef(false);

  const fontFamily = resolveFontFamily(reading.fontFamily);
  const lineHeight = Math.round(reading.fontSize * reading.lineHeightMultiplier);
  const baseFontWeight: '400' | '600' | '800' =
    reading.fontWeight === 'regular'
      ? '400'
      : reading.fontWeight === 'bold'
        ? '800'
        : '600';
  const guideThickness = Math.max(0, Math.min(4, reading.guideLineThickness ?? 1));

  // Smart reading-line anchor positioning for the 2 distinct product modes:
  // 1) Smartphone Camera Recording (overlayMode === true):
  //    Pinned right at the very top so the speaker's eyes stay locked near the smartphone camera lens.
  // 2) Dedicated Teleprompter Mode (overlayMode === false, used with external camera/rig):
  //    Centered vertically in the middle of the screen (50%) in both landscape and portrait.
  const anchorY = useMemo(() => {
    if (overlayMode) {
      if (frontCameraTopAnchor && !isLandscape) {
        return 10;
      }
      return 14;
    }
    return Math.max(40, Math.round(viewportHeight * 0.5 - lineHeight * 0.5));
  }, [frontCameraTopAnchor, isLandscape, lineHeight, overlayMode, viewportHeight]);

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

  const getWordContentY = useCallback(
    (index: number): number | null => {
      const pIdx = tokenToParagraph[index];
      if (pIdx === undefined) return null;
      const pY = paragraphYRef.current[pIdx];
      const wY = wordYInParagraphRef.current[index];
      if (pY === undefined || wY === undefined) return null;
      return pY + wY;
    },
    [tokenToParagraph]
  );

  const scrollToCurrentWord = useCallback(
    (animated: boolean) => {
      if (userDraggingRef.current) return;
      const currentY = getWordContentY(currentWordIndex);
      if (currentY === null) return;

      const desiredY = Math.max(0, Math.round(currentY));
      if (Math.abs(desiredY - lastScrollTargetRef.current) >= 2) {
        lastScrollTargetRef.current = desiredY;
        scrollRef.current?.scrollTo({ y: desiredY, animated });
      }
    },
    [currentWordIndex, getWordContentY]
  );

  // Re-sync scroll immediately whenever screen orientation or viewport dimensions change
  useEffect(() => {
    lastScrollTargetRef.current = -1;
    const t = setTimeout(() => scrollToCurrentWord(false), 60);
    return () => clearTimeout(t);
  }, [winWidth, winHeight, anchorY, scrollToCurrentWord]);

  useEffect(() => {
    scrollToCurrentWord(true);
  }, [scrollToCurrentWord, layoutVersion]);

  const handleViewportLayout = (e: LayoutChangeEvent) => {
    setViewportHeight(e.nativeEvent.layout.height);
    lastScrollTargetRef.current = -1;
    setLayoutVersion((v) => v + 1);
  };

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
      {/* Reading-line focal markers centered vertically on the active word line */}
      <View
        pointerEvents="none"
        style={[
          styles.focusGuideRow,
          { top: anchorY + Math.max(0, Math.round((lineHeight - 24) / 2)) },
        ]}
      >
        <View style={[styles.focusMarker, { backgroundColor: reading.highlightColor }]} />
        {guideThickness > 0 ? (
          <View
            style={[
              styles.focusLineHair,
              {
                height: guideThickness,
                opacity: Math.min(0.45, 0.14 + guideThickness * 0.08),
                backgroundColor: reading.highlightColor,
              },
            ]}
          />
        ) : (
          <View style={{ flex: 1 }} />
        )}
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
            }, 450);
          }}
          contentContainerStyle={{
            paddingTop: anchorY,
            paddingBottom: Math.max(reading.verticalMargin, viewportHeight * 0.8),
            paddingHorizontal: reading.horizontalMargin,
            alignItems: 'center',
          }}
        >
          <Pressable
            onPress={onBackgroundPress}
            style={{ width: `${reading.textWidthPercent}%` }}
          >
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
                style={[styles.paragraph, { marginBottom: Math.round(reading.fontSize * 0.68) }]}
              >
                {group.tokens.map((token) => {
                  const isCurrent = token.index === currentWordIndex;
                  const isNext = token.index === currentWordIndex + 1;
                  const isPast = token.index < currentWordIndex;

                  return (
                    <Pressable
                      key={token.index}
                      onPress={() => {
                        if (onBackgroundPress) {
                          onBackgroundPress();
                        }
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
                          fontSize: token.isHeading
                            ? Math.round(reading.fontSize * 1.24)
                            : reading.fontSize,
                          lineHeight: token.isHeading
                            ? Math.round(lineHeight * 1.24)
                            : lineHeight,
                          fontFamily,
                          fontWeight: isCurrent
                            ? '900'
                            : token.isHeading || token.isBold
                              ? '800'
                              : isNext
                                ? '700'
                                : baseFontWeight,
                          color: isCurrent
                            ? reading.highlightColor
                            : token.customColor ?? reading.textColor,
                          opacity: isPast ? 0.28 : isNext || token.isHeading ? 1 : 0.92,
                        }}
                      >
                        {token.raw}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Pressable>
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
