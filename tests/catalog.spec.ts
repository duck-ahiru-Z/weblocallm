import { test, expect } from "@playwright/test";
test("比較ペアの左右入れ替えと重複防止", async ({ page }) => {
  await page.goto("/compare/");
  const left = page.getByLabel("左のモデル"),
    right = page.getByLabel("右のモデル");
  await left.selectOption("lfm-jp");
  await right.selectOption("lfm-jp");
  await expect(left).toHaveValue("qwen");
  await expect(right).toHaveValue("lfm-jp");
});
if (process.env.REAL === "catalog")
  test("追加GGUFの生成・順次比較・削除", async ({ page }) => {
    test.setTimeout(600000);
    await page.goto("/chat/");
    const done = async () => {
      const status = page.locator(".notice");
      await expect(status).toHaveText(/完了|エラー/, { timeout: 180000 });
      expect(await status.innerText()).toContain("完了");
    };
    for (const id of ["lfm-jp", "qwen-cpu"]) {
      await page.getByLabel("モデル", { exact: true }).selectOption(id);
      await page.getByRole("button", { name: "新規チャット" }).click();
      await page.getByText("取得", { exact: true }).click();
      await done();
      await page
        .getByLabel("質問", { exact: true })
        .fill("日本の首都はどこですか？日本語で短く答えてください。");
      await page.getByText("送信", { exact: true }).click();
      await done();
      await expect(page.locator(".answer")).toBeVisible();
      console.log(id, (await page.locator(".answer").innerText()).slice(0, 90));
    }
    await page.locator("nav").getByText("天秤比較").click();
    await page.getByLabel("左のモデル").selectOption("lfm-jp");
    await page.getByLabel("右のモデル").selectOption("qwen-cpu");
    await page.getByLabel("質問", { exact: true }).fill("こんにちは");
    await page.getByText("送信", { exact: true }).click();
    await done();
    await expect(page.locator(".answer")).toHaveCount(2);
    await page.locator("nav").getByText("ストレージ管理").click();
    await expect(page.locator('article[data-saved="true"]')).toHaveCount(2);
    page.once("dialog", (d) => d.accept());
    await page.getByText("全モデル削除").click();
    await done();
    await expect(page.locator('article[data-saved="true"]')).toHaveCount(0);
  });
