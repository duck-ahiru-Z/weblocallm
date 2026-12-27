import { test, expect } from "@playwright/test";
test("診断結果と目的別の推薦をモデル取得なしで確認", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/device/");
  await expect(page.getByText("CPU 論理コア数")).toBeVisible();
  await page.getByRole("button", { name: "軽さ", exact: true }).click();
  const pick = page
    .locator("article")
    .filter({ hasText: "このPCへのおすすめ" });
  await expect(pick).toContainText("SmolLM2");
  await page.getByRole("button", { name: "日本語", exact: true }).click();
  await expect(pick).toContainText("日本語");
  await page.getByText("GPUの詳細とVRAMの補足").click();
  await page.getByLabel("搭載VRAM", { exact: false }).fill("512");
  await expect(page.getByText("入力値 512 MB", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "再診断" }).click();
  await expect(page.locator(".notice")).toHaveText("完了");
  await expect(page.locator("article[data-saved=true]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
