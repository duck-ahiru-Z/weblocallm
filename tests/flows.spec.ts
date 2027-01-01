import { test, expect } from "@playwright/test";
if (process.env.REAL === "flows")
  test("シークレットと順次比較、測定", async ({ page }) => {
    test.setTimeout(480000);
    await page.goto("/settings/");
    await page.getByRole("checkbox").check();
    const nav = async (name: string) => {
      await page.locator("nav").getByText(name, { exact: true }).click();
      await expect(page.locator("h1")).toHaveText(name);
    };
    await nav("モデル一覧");
    const status = page.locator(".notice");
    const done = async () => {
      await expect(status).toContainText(/完了|エラー/, { timeout: 160000 });
      expect(await status.innerText()).toContain("完了");
    };
    for (let i = 0; i < 2; i++) {
      await page.getByText("取得", { exact: true }).first().click();
      await done();
    }
    await nav("ストレージ管理");
    await page.getByText("保存状態を再確認").click();
    await done();
    const cards = page.locator('article[data-saved="true"]');
    await expect(cards).toHaveCount(2);
    for (const card of await cards.all()) {
      await card.getByText("動作確認", { exact: true }).click();
      await done();
      await expect(card).toContainText("実行成功");
    }
    await nav("端末診断");
    const recommendation = page
      .locator("article")
      .filter({ hasText: "このPCへのおすすめ" });
    await page.getByRole("button", { name: "軽さ", exact: true }).click();
    await expect(recommendation).toContainText("この端末で生成に成功しました");
    await expect(recommendation).toContainText("SmolLM2");
    await page.getByRole("button", { name: "バランス", exact: true }).click();
    await expect(
      page.locator("article").filter({ hasText: "実行成功" }),
    ).toHaveCount(2);
    await nav("チャット");
    await page.getByLabel("質問", { exact: true }).fill("What is 7 plus 3?");
    await page.getByText("送信", { exact: true }).click();
    await done();
    await expect(page.locator(".answer")).toBeVisible();
    const count = () =>
      page.evaluate(
        () =>
          new Promise<number>((resolve, reject) => {
            const req = indexedDB.open("local-dialogues");
            req.onsuccess = () => {
              const db = req.result;
              const c = db
                .transaction("sessions")
                .objectStore("sessions")
                .count();
              c.onsuccess = () => {
                resolve(c.result);
                db.close();
              };
              c.onerror = () => reject(c.error);
            };
            req.onerror = () => reject(req.error);
          }),
      );
    expect(await count()).toBe(0);
    await nav("設定");
    await page.getByRole("checkbox").uncheck();
    await nav("天秤比較");
    await page.getByText("質問例").click();
    await page.getByText("送信", { exact: true }).click();
    await done();
    await expect(page.locator(".answer")).toHaveCount(2);
    expect(await count()).toBe(1);
    await nav("ベンチマーク");
    await page.getByText("測定開始").click();
    await done();
    await expect(page.locator(".answer")).toHaveCount(2);
    await expect(page.locator("meter")).toHaveCount(2);
    expect(await count()).toBe(2);
    await nav("ストレージ管理");
    page.once("dialog", (d) => d.accept());
    await page.getByText("全モデル削除").click();
    await done();
    await expect(cards).toHaveCount(0);
    await expect(page.getByText(/実行成功/)).toHaveCount(0);
  });
