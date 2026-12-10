import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMutation } from "convex/react";

import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useToast } from "@/hooks/use-toast";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const AddLabelDialogContent = () => {
  type LabelFormValues = { name: string };

  const form = useForm<LabelFormValues>({ defaultValues: { name: "" } });
  const { toast } = useToast();
  const router = useRouter();

  const createALabel = useMutation(api.queries.labels.createALabel);

  const onSubmit = async ({ name }: LabelFormValues) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }

    const labelId = await createALabel({ name: trimmedName });

    if (!labelId) {
      toast({
        title: "Couldn't create the label. Please try again.",
        duration: 3000,
      });
    } else {
      toast({
        title: "Label created",
        duration: 3000,
      });
      form.reset({ name: "" });
      router.push(`/loggedin/filter-labels/${labelId}`);
    }
  };

  return (
    <DialogContent className="flex max-w-xl flex-col text-right lg:h-56 lg:flex-row lg:justify-between">
      <DialogHeader className="w-full">
        <DialogTitle>Add a Label</DialogTitle>
        <DialogDescription className="capitalize">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="my-2 space-y-2 rounded-sm border-2 border-brand-ink/15 bg-brand-paper p-6"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        id="name"
                        type="text"
                        placeholder="Label name"
                        required
                        className="border-0 text-lg font-semibold"
                        {...field}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <Button type="submit">Add</Button>
            </form>
          </Form>
        </DialogDescription>
      </DialogHeader>
    </DialogContent>
  );
};

export default AddLabelDialogContent;
