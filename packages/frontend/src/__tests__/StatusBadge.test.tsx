import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '@/components/StatusBadge';

describe('StatusBadge', () => {
  it('renders each status label', () => {
    const { rerender } = render(<StatusBadge status="Received" testId="b" />);
    expect(screen.getByTestId('b')).toHaveTextContent('Received');
    rerender(<StatusBadge status="Ready" testId="b" />);
    expect(screen.getByTestId('b')).toHaveTextContent('Ready');
    rerender(<StatusBadge status="Downloaded" testId="b" />);
    expect(screen.getByTestId('b')).toHaveTextContent('Downloaded');
  });
});
