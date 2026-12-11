import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { ThemePickerModal } from '@/components/theme/ThemePickerModal';

function ThemeTestHarness() {
  const { settings, tokens } = useTheme();
  return (
    <div>
      <span data-testid="mode">{settings.mode}</span>
      <span data-testid="seed">{settings.seedColor}</span>
      <span data-testid="primary">{tokens.primary}</span>
      <ThemePickerModal isOpen onClose={() => {}} />
    </div>
  );
}

describe('ThemePickerModal & ThemeContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('updates active Material You preset and toggles dark/light mode interactively', () => {
    render(
      <ThemeProvider>
        <ThemeTestHarness />
      </ThemeProvider>,
    );

    const initialPrimary = screen.getByTestId('primary').textContent;
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');

    fireEvent.click(screen.getByRole('button', { name: /Coral Pulse/i }));
    expect(screen.getByTestId('seed')).toHaveTextContent('#FF5252');
    expect(screen.getByTestId('primary').textContent).not.toBe(initialPrimary);

    fireEvent.click(screen.getByRole('button', { name: /Light/i }));
    expect(screen.getByTestId('mode')).toHaveTextContent('light');
  });
});
