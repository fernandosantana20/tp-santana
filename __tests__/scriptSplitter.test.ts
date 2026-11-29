import { tokenizeScript } from '@/core/alignment/tokenizer';
import { splitMultiScriptDocument } from '@/core/importers/scriptSplitter';

describe('Multi-Script Batch Splitter', () => {
  test('splits a document with numbered ROTEIRO headings automatically', () => {
    const doc = `
ROTEIRO 1 - Abertura de Vendas
Olá pessoal, hoje vou mostrar o segredo das gravações naturais.

ROTEIRO 2 - Dica de Iluminação
Muita gente esquece que a luz principal precisa ficar de frente para o rosto.

ROTEIRO 3 - Chamada para Ação
Se você gostou dessas dicas, clique no link da bio agora mesmo!
`;

    const items = splitMultiScriptDocument(doc, 'auto', 'Importado');
    expect(items).toHaveLength(3);
    expect(items[0]?.title).toBe('ROTEIRO 1 - Abertura de Vendas');
    expect(items[0]?.content).toContain('segredo das gravações naturais');
    expect(items[1]?.title).toBe('ROTEIRO 2 - Dica de Iluminação');
    expect(items[2]?.title).toBe('ROTEIRO 3 - Chamada para Ação');
  });

  test('splits a document separated by --- dividers or page breaks', () => {
    const doc = `Primeiro Vídeo
Bem-vindos ao primeiro vídeo da série.
---
Segundo Vídeo
Agora vamos falar sobre áudio profissional no smartphone.
---
Terceiro Vídeo
Por fim, vamos revisar a edição rápida para Reels.`;

    const items = splitMultiScriptDocument(doc, 'auto', 'Vídeo');
    expect(items).toHaveLength(3);
    expect(items[0]?.title).toBe('Primeiro Vídeo');
    expect(items[1]?.title).toBe('Segundo Vídeo');
    expect(items[2]?.title).toBe('Terceiro Vídeo');
  });

  test('splits by paragraph blocks when paragraphs mode is chosen', () => {
    const doc = `Fala pessoal, dica rápida número um para melhorar sua dicção na câmera.

Fala pessoal, dica rápida número dois para manter o contato visual com a lente.`;

    const items = splitMultiScriptDocument(doc, 'paragraphs', 'Reel');
    expect(items).toHaveLength(2);
    expect(items[0]?.wordCount).toBeGreaterThan(5);
    expect(items[1]?.wordCount).toBeGreaterThan(5);
  });

  test('handles agency PDFs with ordinal REELS headings and merges consecutive pages of the same Reel', () => {
    const doc = [
      'ROTEIRO',
      '. 1º REELS .\nHormônios não são assunto apenas da menopausa.\nTAKE 1\nSe você acha que só precisa prestar atenção nos seus hormônios...',
      '. 2º REELS .\nPor que copiar o tratamento da sua amiga pode não funcionar?\nTAKE 1\nEu escuto isso no consultório mais do que você imagina.\nObjetivo: Reforçar a importância da individualização.',
      '. 2º REELS .\nPor que copiar o tratamento da sua amiga pode não funcionar?\nTAKE 6\nEntão use a experiência da sua amiga para começar uma conversa.\nObjetivo: Reforçar a importância da individualização.',
      '. 3º REELS .\n3 situações em que o desconforto íntimo atrapalha sua rotina.\nTAKE 1\nPrimeira: durante os exercícios físicos.',
      'GRIVO marketing',
    ].join('\n\f\n');

    const items = splitMultiScriptDocument(doc, 'auto', 'Reels', true);
    expect(items).toHaveLength(3);
    expect(items[0]?.title).toContain('1º REELS');
    expect(items[1]?.title).toContain('2º REELS');
    expect(items[1]?.content).not.toContain('TAKE 1');
    expect(items[1]?.content).toContain('consultório');
    expect(items[1]?.content).toContain('experiência da sua amiga');
    expect(items[2]?.title).toContain('3º REELS');
  });

  test('merges Canva multi-page Reels by identical Objetivo even when REELS header is an image', () => {
    const canvaPdf = [
      'TAKE 1\n“Eu escuto isso no consultório mais do que você imagina.”\nPor que copiar o tratamento da sua amiga pode não funcionar?\nObjetivo: Reforçar a importância da individualização no tratamento hormonal.',
      'TAKE 6\n“Então use a experiência da sua amiga para começar uma conversa.”\nPor que copiar o tratamento da sua amiga pode não funcionar?\nObjetivo: Reforçar a importância da individualização no tratamento hormonal.',
      'TAKE 1\n“3 situações em que o desconforto íntimo atrapalha sua rotina.”\nObjetivo: Mostrar que o desconforto impacta atividades do dia a dia.',
    ].join('\n\f\n');

    const items = splitMultiScriptDocument(canvaPdf, 'auto', 'Reels', true);
    expect(items).toHaveLength(2);
    expect(items[0]?.content).toContain('consultório');
    expect(items[0]?.content).toContain('experiência da sua amiga');
    expect(items[0]?.content).not.toContain('TAKE 1');
    expect(items[0]?.content).not.toContain('Objetivo:');
  });

  test('parses inline heading, bold, and color tags cleanly without breaking speech tokens', () => {
    const tokens = tokenizeScript('# Tema Principal\nTexto **forte** e [amarelo]destaque[/amarelo].');
    expect(tokens[0]?.raw).toBe('Tema');
    expect(tokens[0]?.isHeading).toBe(true);
    const forte = tokens.find((t) => t.normalized === 'forte');
    expect(forte?.isBold).toBe(true);
    const destaque = tokens.find((t) => t.normalized === 'destaque');
    expect(destaque?.customColor).toBe('#FACC15');
  });
});
