import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMutation } from "convex/react";

import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useToast } from "@/hooks/use-toast";
import { isNeonDataBackend } from "@/lib/data/backend";
import { useCreateProjectMutation } from "@/lib/query/hooks";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

type ProjectFormValues = { name: string };

function AddProjectForm({
  onCreate,
}: {
  onCreate: (name: string) => Promise<string | null | undefined>;
}) {
  const form = useForm<ProjectFormValues>({ defaultValues: { name: "" } });
  const { toast } = useToast();
  const router = useRouter();

  const onSubmit = async ({ name }: ProjectFormValues) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }

    const projectId = await onCreate(trimmedName);

    if (!projectId) {
      toast({
        title: "Couldn't create the project. Please try again.",
        duration: 3000,
      });
    } else {
      toast({
        title: "Project created",
        duration: 3000,
      });
      form.reset({ name: "" });
      router.push(`/loggedin/projects/${projectId}`);
    }
  };

  return (
    <DialogContent className="max-w-xl lg:h-56 flex flex-col md:flex-row lg:justify-between text-right">
      <DialogHeader className="w-full">
        <DialogTitle>Add a Project</DialogTitle>
        <DialogDescription className="capitalize">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-2 border-2 p-6 border-gray-200 my-2 rounded-sm border-foreground/20"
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
                        placeholder="Project name"
                        required
                        className="border-0 font-semibold text-lg"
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

function AddProjectDialogContentConvex() {
  const createAProject = useMutation(api.queries.projects.createAProject);
  return (
    <AddProjectForm
      onCreate={async (name) => createAProject({ name })}
    />
  );
}

function AddProjectDialogContentNeon() {
  const createNeon = useCreateProjectMutation();
  return (
    <AddProjectForm
      onCreate={async (name) => (await createNeon.mutateAsync(name)).id}
    />
  );
}

export default function AddProjectDialogContent() {
  if (isNeonDataBackend()) return <AddProjectDialogContentNeon />;
  return <AddProjectDialogContentConvex />;
}
