import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Trash2 } from 'lucide-react';

type DeleteConfirmDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
    type: 'budget' | 'grouping';
    title?: string;
    description?: string;
    confirmLabel?: string;
};

export function DeleteConfirmDialog({
    open,
    onOpenChange,
    onConfirm,
    type,
    title,
    description,
    confirmLabel = 'Delete',
}: DeleteConfirmDialogProps) {
    const resolvedTitle = title ?? 'Confirm Deletion';
    const resolvedDescription =
        description ??
        `Are you sure you want to delete this ${type}? This action cannot be undone.`;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-lg font-semibold text-red-600">
                        {resolvedTitle}
                    </DialogTitle>
                </DialogHeader>
                <p className="text-sm text-gray-600">{resolvedDescription}</p>
                <DialogFooter className="mt-4 flex justify-end gap-2">
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        Cancel
                    </Button>
                    <Button variant="destructive" onClick={onConfirm}>
                        <Trash2 size={16} className="mr-1" /> {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
