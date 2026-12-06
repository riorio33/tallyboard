// DeleteConfirmDialog.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';

describe('DeleteConfirmDialog', () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each(['budget', 'grouping'] as const)(
        'renders dialog content correctly when open for type: %s',
        (type) => {
            render(
                <DeleteConfirmDialog
                    open={true}
                    onOpenChange={onOpenChange}
                    onConfirm={onConfirm}
                    type={type}
                />,
            );

            // Title
            expect(screen.getByText('Confirm Deletion')).toBeInTheDocument();

            // Dynamic body text
            expect(
                screen.getByText(
                    new RegExp(
                        `Are you sure you want to delete this ${type}\\? This action cannot be undone\\.`,
                        'i',
                    ),
                ),
            ).toBeInTheDocument();

            // Buttons exist
            expect(
                screen.getByRole('button', { name: /Cancel/i }),
            ).toBeInTheDocument();

            expect(
                screen.getByRole('button', { name: /Delete/i }),
            ).toBeInTheDocument();
        },
    );

    it.each(['budget', 'grouping'] as const)(
        'calls onOpenChange with false when Cancel is clicked for type: %s',
        (type) => {
            render(
                <DeleteConfirmDialog
                    open={true}
                    onOpenChange={onOpenChange}
                    onConfirm={onConfirm}
                    type={type}
                />,
            );

            fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
            expect(onOpenChange).toHaveBeenCalledWith(false);
        },
    );

    it.each(['budget', 'grouping'] as const)(
        'calls onConfirm when Delete is clicked for type: %s',
        (type) => {
            render(
                <DeleteConfirmDialog
                    open={true}
                    onOpenChange={onOpenChange}
                    onConfirm={onConfirm}
                    type={type}
                />,
            );

            fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
            expect(onConfirm).toHaveBeenCalled();
        },
    );

    it.each(['budget', 'grouping'] as const)(
        'does not render dialog content when open is false for type: %s',
        (type) => {
            render(
                <DeleteConfirmDialog
                    open={false}
                    onOpenChange={onOpenChange}
                    onConfirm={onConfirm}
                    type={type}
                />,
            );

            expect(
                screen.queryByText('Confirm Deletion'),
            ).not.toBeInTheDocument();
        },
    );
});
