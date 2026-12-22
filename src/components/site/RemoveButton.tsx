"use client";

import { useState } from "react";
import { type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";

interface RemoveButtonProps {
  /** Address of the item in the backend, such as `books/<id>`. */
  path: string;
  /** What it is, in one or two words, such as "comment". */
  what: string;
  description?: string;
  /** The list to load again afterwards. */
  queryKey: QueryKey;
  /** Shown beside the icon. Without it, only the icon shows. */
  label?: string;
  className?: string;
  onRemoved?: () => void;
}

/** Deletes one item after asking. The server decides who may; show this only to those who can. */
export const RemoveButton = ({ path, what, description = "You can't undo this.", queryKey, label, className, onRemoved }: RemoveButtonProps) => {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => unwrap(api.remove(path)),
    onSuccess: () => {
      toast.success(`The ${what} is deleted.`);
      setAsking(false);
      onRemoved?.();
      return queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <>
      <Button
        type="button"
        variant={label ? "secondary" : "ghost"}
        size={label ? "default" : "icon"}
        aria-label={label ? undefined : `Delete this ${what}`}
        className={className}
        onClick={() => setAsking(true)}
      >
        <Trash2 /> {label}
      </Button>
      <ConfirmDialog
        open={asking}
        destructive
        busy={remove.isPending}
        title={`Delete this ${what}?`}
        description={description}
        confirmLabel={`Delete ${what}`}
        onConfirm={() => remove.mutate()}
        onClose={() => setAsking(false)}
      />
    </>
  );
};
