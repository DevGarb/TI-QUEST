/**
 * Quadro de clique do ponteiro da interface (T145).
 *
 * Cursor não aceita animação: o sistema desenha o ponteiro fora da página e nenhuma regra de `animation`
 * ou `transition` chega nele. O único jeito de ter resposta no clique é trocar a imagem, e é isso que esta
 * marca faz — enquanto o botão está apertado, `html` ganha `clicando` e o `index.css` troca a luva aberta
 * pela luva fechada. Fica no documento, não numa tela: menu e painel abrem em portal, e assim o clique
 * responde igual na vila, no menu e nas telas de fora do jogo.
 *
 * A arena não usa isto: lá o canvas tem o cursor dele, com os dois quadros da espada.
 */
const MARCA = 'clicando';

/** Liga a marca de clique no documento. Devolve a função que desfaz, para o teste e para o HMR. */
export function instalaCursorClique(doc: Document = document): () => void {
  const raiz = doc.documentElement;
  const aperta = (e: MouseEvent) => {
    if (e.button === 0) raiz.classList.add(MARCA);
  };
  const solta = () => raiz.classList.remove(MARCA);
  doc.addEventListener('mousedown', aperta);
  doc.addEventListener('mouseup', solta);
  doc.addEventListener('mouseleave', solta);
  // Sem isto a luva ficava fechada para sempre quando o clique abria um menu do sistema ou trocava de aba.
  doc.defaultView?.addEventListener('blur', solta);
  return () => {
    doc.removeEventListener('mousedown', aperta);
    doc.removeEventListener('mouseup', solta);
    doc.removeEventListener('mouseleave', solta);
    doc.defaultView?.removeEventListener('blur', solta);
    solta();
  };
}
