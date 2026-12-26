import { test, expect } from "@playwright/test";
test("主要画面と初期通信", async ({ page }) => {
  const external: string[] = [];
  page.on("response", (r) => {
    if (r.status() >= 400) external.push(r.url());
  });
  page.on("request", (r) => {
    if (r.url().startsWith("https:")) external.push(r.url());
  });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of [
      "",
      "models",
      "models/smol",
      "chat",
      "benchmark",
      "compare",
      "device",
      "storage",
      "settings",
    ]) {
      await page.goto("/" + route + (route ? "/" : ""));
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
  await page.getByRole("checkbox").check();
  await page.locator("nav").getByText("チャット").click();
  await expect(page.locator("h1")).toHaveText("チャット");
  await expect(page.locator(".notice")).toContainText("シークレット");
  expect(external).toEqual([]);
});
if (process.env.REAL === "cpu" || process.env.REAL === "gpu")
  test("実推論", async ({ page }) => {
    test.setTimeout(240000);
    page.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
    });
    page.on("pageerror", (e) => console.log(e.message));
    page.on("requestfailed", (r) =>
      console.log(r.url().split("?")[0], r.failure()),
    );
    page.on("console", (c) => {
      if (c.type() === "error") console.log(c.text().slice(0, 300));
    });
    await page.goto("/chat/");
    console.log(
      "adapter",
      await page.evaluate(async () => {
        const a = await navigator.gpu?.requestAdapter();
        return [a?.info.vendor, a?.info.architecture, a?.info.description];
      }),
    );
    if (process.env.REAL === "gpu")
      await page.locator("select").selectOption("qwen");
    const status = page.getByRole("status").first();
    await page
      .getByRole("button", { name: "取得", exact: true })
      .click({ timeout: 12000 });
    await expect(status).toHaveText(/完了|エラー/, { timeout: 160000 });
    console.log(await status.textContent());
    await expect(status).toHaveText("完了");
    await page.getByText("質問例").click();
    await page.getByText("送信", { exact: true }).click();
    await expect(status).toHaveText(/完了|エラー/, { timeout: 60000 });
    console.log(
      await status.textContent(),
      await page.locator(".answer").allTextContents(),
    );
    await expect(status).toHaveText("完了");
    await expect(page.locator(".answer")).toBeVisible();
    console.log(await page.locator(".results").innerText());
    if (process.env.REAL === "cpu") {
      await page
        .getByLabel("質問", { exact: true })
        .fill("What country is it in?");
      await page.getByText("送信", { exact: true }).click();
      await expect(page.locator(".answer")).toHaveCount(2, { timeout: 60000 });
      await expect(status).toHaveText("完了", { timeout: 60000 });
      await page.reload();
      await page.getByRole("button", { name: /What is the capital/ }).click();
      await expect(page.locator(".answer")).toHaveCount(2);
      await page.getByText("再生成").click();
      await expect(status).toContainText("生成中", { timeout: 30000 });
      await page.getByText("停止", { exact: true }).click();
      await expect(status).toContainText("停止しました", { timeout: 30000 });
    }
    page.once("dialog", (d) => d.accept());
    await page.locator("article").getByText("削除", { exact: true }).click();
    await expect(page.getByText("取得", { exact: true })).toBeEnabled({
      timeout: 15000,
    });
  });
