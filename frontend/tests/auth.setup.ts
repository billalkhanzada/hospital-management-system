import { expect, test as setup } from "@playwright/test";
import { demoPassword, emailFor, ROLES, signIn, stateFor } from "./helpers";

for (const role of ROLES) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await signIn(page, emailFor(role), demoPassword());
    await expect(page.getByRole("heading", { name: /^Hello/ })).toBeVisible();
    await page.context().storageState({ path: stateFor(role) });
  });
}
