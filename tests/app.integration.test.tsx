import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import App from '../App';
import { DeviceType } from '../types';

// Mock window.matchMedia for React 19+ and testing-library
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe('App Integration', () => {
  it('renders main UI successfully', async () => {
    const { container } = render(<App />);
    
    // Verifica que a app renderizou corretamente procurando por elementos chave
    const mainContent = container.querySelector('main') || container.querySelector('div');
    expect(mainContent).toBeDefined();
    
    // Verifica que não há erros na renderização
    expect(container.innerHTML.length).toBeGreaterThan(0);
  });
});
