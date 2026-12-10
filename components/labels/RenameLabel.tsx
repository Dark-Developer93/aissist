"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { useMutation } from "convex/react";
import { useForm } from "react-hook-form";

import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export default function RenameLabel({
  labelId,
  currentName,
}: {
  labelId: Id<"labels">;
  currentName: string;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const renameLabel = useMutation(api.queries.labels.renameLabel);
  type FormValues = { name: string };
  const form = useForm<FormValues>({
    defaultValues: { name: currentName },
  });

  const onSubmit = async ({ name }: FormValues) => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === currentName) {
      setOpen(false);
      return;
    }
    const result = await renameLabel({ labelId, name: trimmed });
    if (!result) {
      toast({
        title: "Couldn't rename the label. Please try again.",
        duration: 3000,
      });
      return;
    }
    toast({ title: "Label renamed", duration: 3000 });
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          form.reset({ name: currentName });
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" className="group">
          <Pencil className="h-4 w-4 text-brand-ink transition-colors group-hover:text-brand-accentDark" />
          <span className="sr-only">Rename label</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Rename label</DialogTitle>
          <DialogDescription>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="mt-3 space-y-3"
              >
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          id="label-name"
                          type="text"
                          required
                          className="border-brand-ink/15 text-lg font-semibold"
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Save</Button>
                </div>
              </form>
            </Form>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
