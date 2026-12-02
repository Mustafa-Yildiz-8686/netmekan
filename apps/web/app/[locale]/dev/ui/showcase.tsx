"use client";

import { MoreHorizontal, Settings, User } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  Avatar,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Input,
  Pagination,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  useToast,
} from "@netmekan/ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

export function DevUiShowcase() {
  const t = useTranslations("DevUi");
  const common = useTranslations("Common");
  const { toast } = useToast();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title={t("buttons")}>
        <div className="flex flex-wrap gap-2">
          <Button>{t("buttonPrimary")}</Button>
          <Button variant="secondary">{t("buttonSecondary")}</Button>
          <Button variant="danger">{t("buttonDanger")}</Button>
          <Button variant="ghost">{t("buttonGhost")}</Button>
          <Button disabled>{t("buttonDisabled")}</Button>
        </div>
      </Section>

      <Section title={t("inputs")}>
        <Input label={t("inputLabel")} placeholder={t("inputPlaceholder")} hint={t("inputHint")} />
        <Input
          label={t("inputLabel")}
          placeholder={t("inputPlaceholder")}
          error={t("inputError")}
          defaultValue="not-an-email"
        />
        <Textarea
          label={t("textareaLabel")}
          placeholder={t("textareaPlaceholder")}
          hint={t("inputHint")}
        />
      </Section>

      <Section title={t("dialog")}>
        <Dialog>
          <DialogTrigger asChild>
            <Button>{t("openDialog")}</Button>
          </DialogTrigger>
          <DialogContent closeLabel={common("close")}>
            <DialogHeader>
              <DialogTitle>{t("dialogTitle")}</DialogTitle>
              <DialogDescription>{t("dialogBody")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary">{common("cancel")}</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button>{t("confirm")}</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Section>

      <Section title={t("dropdown")}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary">
              <MoreHorizontal aria-hidden="true" className="size-4" />
              {t("openDropdown")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>{t("dropdown")}</DropdownMenuLabel>
            <DropdownMenuItem>
              <User aria-hidden="true" className="size-4" />
              {t("dropdownItem1")}
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings aria-hidden="true" className="size-4" />
              {t("dropdownItem2")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>{t("dropdownItem3")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Section>

      <Section title={t("tabs")}>
        <Tabs defaultValue="general">
          <TabsList>
            <TabsTrigger value="general">{t("tab1")}</TabsTrigger>
            <TabsTrigger value="security">{t("tab2")}</TabsTrigger>
            <TabsTrigger value="notifications">{t("tab3")}</TabsTrigger>
          </TabsList>
          <TabsContent value="general">{t("tab1Body")}</TabsContent>
          <TabsContent value="security">{t("tab2Body")}</TabsContent>
          <TabsContent value="notifications">{t("tab3Body")}</TabsContent>
        </Tabs>
      </Section>

      <Section title={t("toast")}>
        <Button
          onClick={() =>
            toast({ title: t("toastTitle"), description: t("toastBody"), variant: "success" })
          }
        >
          {t("showToast")}
        </Button>
      </Section>

      <Section title={t("avatar")}>
        <div className="flex items-center gap-3">
          <Avatar fallback="N" size="sm" />
          <Avatar fallback="Me" size="md" />
          <Avatar fallback="A" size="lg" />
        </div>
      </Section>

      <Section title={t("card")}>
        <Card>
          <CardHeader>
            <CardTitle>{t("cardTitle")}</CardTitle>
          </CardHeader>
          <CardContent>{t("cardBody")}</CardContent>
        </Card>
      </Section>

      <Section title={t("skeleton")}>
        <div className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Section>

      <Section title={t("pagination")}>
        <Pagination
          page={3}
          totalPages={12}
          hrefFor={(page) => `#page-${page}`}
          previousLabel={t("previousPage")}
          nextLabel={t("nextPage")}
          ariaLabel={t("pagination")}
        />
      </Section>

      <Section title={t("emptyState")}>
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={<Button size="sm">{t("emptyAction")}</Button>}
        />
      </Section>
    </div>
  );
}
