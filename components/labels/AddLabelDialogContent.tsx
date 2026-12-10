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
import { isNeonDataBackend } from "@/lib/data/backend";
import { useCreateLabelMutation } from "@/lib/query/hooks";

type LabelFormValues = { name: string };

function AddLabelForm({
  onCreate,
}: {
  onCreate: (name: string) => Promise<string | null>;
}) {
  const form = useForm<LabelFormValues>({ defaultValues: { name: "" } });
  const { toast } = useToast();
  const router = useRouter();

  const onSubmit = async ({ name }: LabelFormValues) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }

    const labelId = await onCreate(trimmedName);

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
}

function AddLabelDialogContentNeon() {
  const create = useCreateLabelMutation();
  return (
    <AddLabelForm
      onCreate={async (name) => {
        const result = await create.mutateAsync(name);
        return result.id;
      }}
    />
  );
}

function AddLabelDialogContentConvex() {
  const createALabel = useMutation(api.queries.labels.createALabel);
  return (
    <AddLabelForm
      onCreate={async (name) => {
        const id = await createALabel({ name });
        return id ? String(id) : null;
      }}
    />
  );
}

const AddLabelDialogContent = () => {
  if (isNeonDataBackend()) return <AddLabelDialogContentNeon />;
  return <AddLabelDialogContentConvex />;
};

export default AddLabelDialogContent;
