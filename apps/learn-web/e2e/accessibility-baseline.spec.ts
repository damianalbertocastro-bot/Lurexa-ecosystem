import { expect, test } from "@playwright/test";

test.describe("Learn accessibility baseline", () => {
  test("keyboard users can skip repeated navigation", async ({ page }) => {
    await page.goto("/");

    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();

    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("the landing page exposes named landmarks and progress semantics", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Footer" })).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Weekly mastery milestone" })).toHaveAttribute("aria-valuenow", "68");
  });

  test("visible interactive controls have accessible names", async ({ page }) => {
    await page.goto("/");

    const unnamed = await page.locator("a, button, input, select, textarea").evaluateAll((elements) =>
      elements
        .filter((element) => {
          const html = element as HTMLElement;
          const style = window.getComputedStyle(html);
          return style.display !== "none" && style.visibility !== "hidden" && html.getClientRects().length > 0;
        })
        .filter((element) => {
          const html = element as HTMLElement;
          const text = html.innerText?.trim();
          const aria = html.getAttribute("aria-label")?.trim();
          const labelledBy = html.getAttribute("aria-labelledby")?.trim();
          const title = html.getAttribute("title")?.trim();
          const input = html instanceof HTMLInputElement || html instanceof HTMLSelectElement || html instanceof HTMLTextAreaElement;
          const label = input && html.id ? document.querySelector(`label[for="${CSS.escape(html.id)}"]`)?.textContent?.trim() : "";
          return !text && !aria && !labelledBy && !title && !label;
        })
        .map((element) => element.outerHTML.slice(0, 180)),
    );

    expect(unnamed, `Visible interactive controls without accessible names: ${unnamed.join(" | ")}`).toEqual([]);
  });

  test("reduced-motion preference suppresses decorative animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const durationSeconds = await page.locator(".animate-fade-slide-up").first().evaluate((element) => {
      const duration = window.getComputedStyle(element).animationDuration;
      return Number.parseFloat(duration);
    });

    expect(durationSeconds).toBeLessThanOrEqual(0.001);
  });

  test("mobile viewport does not introduce horizontal page overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("EN, ES, and FR locales avoid horizontal overflow on desktop and mobile", async ({ page }) => {
    for (const viewport of [
      { width: 1280, height: 800, openDrawer: false },
      { width: 375, height: 812, openDrawer: true },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      for (const localeCode of ["EN", "ES", "FR"]) {
        if (viewport.openDrawer) {
          const toggle = page.getByRole("button", { name: /Open navigation menu/i });
          if (await toggle.isVisible()) {
            await toggle.click();
          }
        }
        const localeBtn = page.locator("header button").filter({ hasText: new RegExp(`^${localeCode}$`) }).first();
        if (await localeBtn.isVisible()) {
          await localeBtn.click();
        }
        if (viewport.openDrawer) {
          const close = page.getByRole("button", { name: /Close navigation menu/i });
          if (await close.isVisible()) {
            await close.click();
          }
        }

        const metrics = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          mainCount: document.querySelectorAll("main").length,
          hasMainId: Boolean(document.querySelector("main#main-content")),
        }));
        expect(metrics.overflow, `${localeCode} overflow at ${viewport.width}px`).toBeLessThanOrEqual(1);
        expect(metrics.mainCount, `${localeCode} single main at ${viewport.width}px`).toBe(1);
        expect(metrics.hasMainId, `${localeCode} #main-content at ${viewport.width}px`).toBe(true);
      }
    }
  });

  test("dark mode toggle applies dark theme with visible heading contrast", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const themeBtn = page.getByRole("button", { name: /Switch to dark theme|dark mode/i }).first();
    await themeBtn.click();

    const themeState = await page.evaluate(() => {
      const html = document.documentElement;
      const isDark = html.getAttribute("data-theme") === "dark" || html.classList.contains("dark");
      const h2 = document.querySelector("main section:nth-of-type(2) h2") ?? document.querySelector("h1");
      const h2Style = h2 ? window.getComputedStyle(h2) : null;
      const bodyStyle = window.getComputedStyle(document.body);
      return {
        isDark,
        headingColor: h2Style?.color ?? "",
        bodyBg: bodyStyle.backgroundColor,
      };
    });

    expect(themeState.isDark).toBe(true);
    expect(themeState.headingColor).not.toBe("");
    expect(themeState.headingColor).not.toBe(themeState.bodyBg);
  });

  test("login and onboarding routes remain single-main and overflow-free on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const route of ["/login", "/onboarding"]) {
      await page.goto(route);
      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        mainCount: document.querySelectorAll("main").length,
      }));
      expect(metrics.overflow, `${route} mobile overflow`).toBeLessThanOrEqual(1);
      expect(metrics.mainCount, `${route} single main`).toBe(1);

      const unnamed = await page.locator("a, button, input, select, textarea").evaluateAll((elements) =>
        elements
          .filter((element) => {
            const html = element as HTMLElement;
            const style = window.getComputedStyle(html);
            return style.display !== "none" && style.visibility !== "hidden" && html.getClientRects().length > 0;
          })
          .filter((element) => {
            const html = element as HTMLElement;
            const text = html.innerText?.trim();
            const aria = html.getAttribute("aria-label")?.trim();
            const labelledBy = html.getAttribute("aria-labelledby")?.trim();
            const title = html.getAttribute("title")?.trim();
            const input = html instanceof HTMLInputElement || html instanceof HTMLSelectElement || html instanceof HTMLTextAreaElement;
            const label = input && html.id ? document.querySelector(`label[for="${CSS.escape(html.id)}"]`)?.textContent?.trim() : "";
            const wrappingLabel = input ? html.closest("label")?.textContent?.trim() : "";
            return !text && !aria && !labelledBy && !title && !label && !wrappingLabel;
          })
          .map((element) => element.outerHTML.slice(0, 180)),
      );
      expect(unnamed, `${route} unnamed controls: ${unnamed.join(" | ")}`).toEqual([]);
    }
  });
});
