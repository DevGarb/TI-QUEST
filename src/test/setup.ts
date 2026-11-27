import '@testing-library/jest-dom/vitest';

// jsdom não implementa <canvas>: devolve null para os componentes pularem o desenho.
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
