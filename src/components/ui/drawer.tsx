import type { ReactNode } from "react";

import {
  Drawer as CareDrawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "./care/drawer";

/**
 * Care FE's bottom drawer. It renders in a portal outside the page, so its
 * content is wrapped in the plugin's style container again.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  leading,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Shown before the title, such as a back button. */
  leading?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <CareDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DrawerContent size="md">
        <div className="care-mtm-container" style={{ display: "contents" }}>
          <DrawerHeader showCloseButton className="px-4 py-3">
            <div className="flex items-start gap-2">
              {leading}
              <div className="flex flex-col gap-1">
                <DrawerTitle>{title}</DrawerTitle>
                {description && (
                  <DrawerDescription>{description}</DrawerDescription>
                )}
              </div>
            </div>
          </DrawerHeader>
          <DrawerBody className="flex flex-col gap-4">{children}</DrawerBody>
          {footer && <DrawerFooter>{footer}</DrawerFooter>}
        </div>
      </DrawerContent>
    </CareDrawer>
  );
}
