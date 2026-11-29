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
});
