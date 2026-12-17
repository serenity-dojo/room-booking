import type { Locator } from "@playwright/test";
import type { Slot } from "../support";

/** One booking in a room's schedule. `item` is the whole entry, to assert on. */
export class ScheduledBooking {
  constructor(readonly item: Locator) {}

  async cancel() {
    await this.item.getByRole("button", { name: "Cancel" }).click();
  }

  async changeTimeTo(slot: Slot) {
    await this.item.getByRole("button", { name: "Edit" }).click();
    await this.item.getByLabel("New start").fill(slot.start);
    await this.item.getByLabel("New end").fill(slot.end);
    await this.item.getByRole("button", { name: "Save" }).click();
  }
}
