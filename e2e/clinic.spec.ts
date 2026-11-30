import { expect, test, type Browser, type Page } from "@playwright/test";
import { cleanup } from "./db";

const stamp = String(Date.now()).slice(-6);
const email = `patient-${stamp}@e2e.example`;

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await cleanup();
});

const login = async (page: Page, who: string) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(`${who}@dentalshow.demo`);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/admin$/);
};
const newPage = async (browser: Browser) => (await browser.newContext()).newPage();
/** The first date with the given weekday (0 = Sunday ... 6 = Saturday) at least `min` days ahead. */
const nextWeekday = (weekday: number, min: number) => {
  const d = new Date(Date.now() + min * 86_400_000);
  while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const fillContact = async (page: Page, name: string, mail: string) => {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(mail);
  await page.getByLabel("Phone").fill("+32 470 12 34 56");
};

test("public site: languages, SEO files, structured data, open badge, treatments and team", async ({ page, request }) => {
  await page.goto("/nl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Een rustig bezoek");
  await page.goto("/fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Une visite sereine");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /*/appointment/thanks");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/en/treatments");
  expect(sitemap).not.toContain("/thanks");
  await page.goto("/en");
  expect(await page.locator('script[type="application/ld+json"]').first().textContent()).toContain("Dentist");
  const badge = page.getByTestId("open-badge");
  await expect(badge).toContainText(/Open now|Closed now/);
  const open = (await badge.getAttribute("data-open")) === "1";
  await expect(badge).toContainText(open ? "until" : "Opens");
  await page.goto("/en/treatments");
  await expect(page.getByTestId("treatment")).toHaveCount(5);
  await page.goto("/en/team");
  await expect(page.getByTestId("dentist")).toHaveCount(3);
  await expect(page.locator('[data-testid=dentist][data-accepting="0"]')).toHaveCount(1);
});

test("the reimbursement calculator follows the treatment category and the age", async ({ page }) => {
  await page.goto("/en/treatments");
  await page.getByTestId("calc-treatment").selectOption({ label: "Check-up and cleaning" });
  await page.getByTestId("calc-age").fill("10");
  await expect(page.getByTestId("calc-fund")).toHaveText("€45 – €75"); // children: fully reimbursed
  await expect(page.getByTestId("calc-you")).toHaveText("€0 – €0");
  await page.getByTestId("calc-age").fill("40");
  await expect(page.getByTestId("calc-fund")).toHaveText("€22.50 – €30"); // half, up to 30
  await expect(page.getByTestId("calc-you")).toHaveText("€22.50 – €45");
  await page.getByTestId("calc-treatment").selectOption({ label: "Braces for children" });
  await page.getByTestId("calc-age").fill("14");
  await expect(page.getByTestId("calc-fund")).toHaveText("€400 – €400"); // 60% capped at 400
  await page.getByTestId("calc-age").fill("20");
  await expect(page.getByTestId("calc-fund")).toHaveText("€0 – €0");
  await page.getByTestId("calc-treatment").selectOption({ label: "Teeth whitening" });
  await expect(page.getByTestId("calc-fund")).toHaveText("€0 – €0");
  await page.getByTestId("calc-age").fill("120");
  await expect(page.getByTestId("calc-invalid")).toBeVisible();
});

test("requesting an appointment: the dentist's days, Saturdays, one open request per treatment, spam", async ({ page, browser }) => {
  await page.goto("/en/appointment");
  await expect(page.getByTestId("dentist-select").locator("option", { hasText: "Dr. Sofie Maes" })).toHaveCount(0); // not taking new patients
  await page.getByTestId("dentist-select").selectOption({ label: "Dr. Lien Peeters (Mon Tue Thu Fri)" });
  await page.getByTestId("date").fill(nextWeekday(3, 12)); // a Wednesday: she does not work
  await expect(page.getByTestId("day-warning")).toBeVisible();
  await page.getByTestId("date").fill(nextWeekday(2, 12)); // a Tuesday
  await expect(page.getByTestId("day-warning")).toHaveCount(0);
  await fillContact(page, `E2E Patient ${stamp}`, email);
  await page.getByTestId("appointment-submit").click();
  await expect(page).toHaveURL(/\/appointment\/thanks/);
  await expect(page.getByTestId("thanks-text")).toBeVisible();
  // the same treatment again while the first request is open
  await page.goto("/en/appointment");
  await page.getByTestId("date").fill(nextWeekday(2, 13));
  await fillContact(page, `E2E Patient ${stamp}`, email.toUpperCase());
  await page.getByTestId("appointment-submit").click();
  await expect(page.getByTestId("appointment-error")).toContainText("already have an open request");
  // Saturday: the afternoon cannot be picked
  await page.goto("/en/appointment");
  await page.getByTestId("date").fill(nextWeekday(6, 12));
  await expect(page.getByTestId("part-select").locator('option[value="AFTERNOON"]')).toBeDisabled();
  // the server refuses a day the dentist does not work even if the page is bypassed
  await page.goto("/en/appointment");
  await page.getByTestId("dentist-select").selectOption({ label: "Dr. Lien Peeters (Mon Tue Thu Fri)" });
  await page.getByTestId("date").fill(nextWeekday(3, 14));
  await page.getByTestId("treatment-select").selectOption({ label: "Filling" });
  await fillContact(page, `E2E Patient ${stamp}`, `other-${stamp}@e2e.example`);
  await page.getByTestId("appointment-submit").click();
  await expect(page.getByTestId("appointment-error")).toContainText("does not work on that day");
  // a bot is refused
  await page.goto("/en/appointment");
  await page.getByTestId("date").fill(nextWeekday(2, 14));
  await fillContact(page, "E2E Bot", `bot-${stamp}@e2e.example`);
  await page.evaluate(() => ((document.getElementById("website") as HTMLInputElement).value = "http://spam.example"));
  await page.getByTestId("appointment-submit").click();
  await expect(page.getByTestId("appointment-error")).toContainText("spam");
  // reception follows the request up
  const staff = await newPage(browser);
  await login(staff, "reception");
  await staff.goto("/en/admin/requests");
  const row = staff.getByTestId("request-row").filter({ hasText: `E2E Patient ${stamp}` });
  await expect(row).toHaveAttribute("data-status", "NEW");
  await row.getByTestId("to-CONTACTED").click();
  await expect(staff.getByTestId("request-row").filter({ hasText: `E2E Patient ${stamp}` })).toHaveAttribute("data-status", "CONTACTED");
  await staff.getByTestId("request-row").filter({ hasText: `E2E Patient ${stamp}` }).getByTestId("to-BOOKED").click();
  await expect(staff.getByTestId("request-row").filter({ hasText: `E2E Patient ${stamp}` })).toHaveAttribute("data-status", "BOOKED");
});

test("a closure day is shown on the home page and blocks requests; the owner can remove it again", async ({ page, browser }) => {
  const day = nextWeekday(4, 20); // a Thursday
  await login(page, "owner");
  await page.goto("/en/admin/closures");
  await page.locator("#cl-date").fill(day);
  await page.locator("#cl-reason").fill(`E2E Training ${stamp}`);
  await page.getByTestId("newcl-submit").click();
  await expect(page.locator(`[data-testid=closure-row][data-reason="E2E Training ${stamp}"]`)).toHaveCount(1);
  const visitor = await newPage(browser);
  await visitor.goto("/en");
  await expect(visitor.getByTestId("closures")).toBeVisible();
  await visitor.goto("/en/appointment");
  await visitor.getByTestId("date").fill(day);
  await fillContact(visitor, `E2E Closed ${stamp}`, `closed-${stamp}@e2e.example`);
  await visitor.getByTestId("appointment-submit").click();
  await expect(visitor.getByTestId("appointment-error")).toContainText("closed that day");
  await page.locator(`[data-testid=closure-row][data-reason="E2E Training ${stamp}"]`).getByTestId("closure-remove").click();
  await expect(page.locator(`[data-testid=closure-row][data-reason="E2E Training ${stamp}"]`)).toHaveCount(0);
  await visitor.goto("/en/appointment");
  await visitor.getByTestId("date").fill(day);
  await fillContact(visitor, `E2E Closed ${stamp}`, `closed-${stamp}@e2e.example`);
  await visitor.getByTestId("appointment-submit").click();
  await expect(visitor).toHaveURL(/\/appointment\/thanks/);
});

test("the owner adds a treatment and a dentist; staff cannot; a message reaches the inbox", async ({ page, browser }) => {
  const desk = await newPage(browser);
  await login(desk, "reception");
  await desk.goto("/en/admin/dentists");
  await expect(desk).toHaveURL(/forbidden=1/);

  await login(page, "owner");
  await page.goto("/en/admin/treatments");
  for (const l of ["En", "Nl", "Fr"]) {
    await page.locator(`#newtm-name${l}`).fill(l === "En" ? `E2E Sealant ${stamp}` : `E2E Sealant ${l}`);
    await page.locator(`#newtm-desc${l}`).fill("Protective coating on molars");
  }
  await page.locator("#newtm-category").selectOption("PREVENTIVE");
  await page.locator("#newtm-min").fill("30");
  await page.locator("#newtm-max").fill("45");
  await page.getByTestId("newtm-submit").click();
  await expect(page.locator(`[data-testid=treatment-row][data-name="E2E Sealant ${stamp}"]`)).toHaveCount(1);
  const visitor = await newPage(browser);
  await visitor.goto("/en/treatments");
  await expect(visitor.getByTestId("treatment").filter({ hasText: `E2E Sealant ${stamp}` })).toContainText("€30 to €45");

  await page.goto("/en/admin/dentists");
  await page.locator("#newdn-name").fill(`E2E Dr. Test ${stamp}`);
  for (const l of ["En", "Nl", "Fr"]) { await page.locator(`#newdn-role${l}`).fill("Dentist"); await page.locator(`#newdn-bio${l}`).fill("Created by the e2e test"); }
  await page.locator("#newdn-wd-6").check();
  await page.getByTestId("newdn-submit").click();
  await expect(page.locator(`[data-testid=dentist-row][data-name="E2E Dr. Test ${stamp}"]`)).toHaveCount(1);
  await visitor.goto("/en/team");
  await expect(visitor.getByTestId("dentist").filter({ hasText: `E2E Dr. Test ${stamp}` })).toContainText("Saturday");

  await visitor.goto("/en/contact");
  await visitor.getByLabel("Your name").fill(`E2E Asker ${stamp}`);
  await visitor.getByLabel("Email").fill(`asker-${stamp}@e2e.example`);
  await visitor.getByLabel("Topic").fill("New patients");
  await visitor.getByLabel("Your message").fill("Are you taking new patients for a family of four?");
  await visitor.getByTestId("contact-submit").click();
  await expect(visitor).toHaveURL(/\/contact\/thanks/);
  await page.goto("/en/admin/messages");
  const msg = page.getByTestId("message-row").filter({ hasText: `E2E Asker ${stamp}` });
  await expect(msg).toHaveAttribute("data-handled", "0");
  await msg.getByTestId("toggle-message").click();
  await expect(page.getByTestId("message-row").filter({ hasText: `E2E Asker ${stamp}` })).toHaveAttribute("data-handled", "1");
});
