/* ==========================================================================
   IELTS Lab – main.js
   Progressive enhancement only: every page still works without it.
     01 helpers
     02 navigation
     03 tabs
     04 exercise checking
     05 transcripts & audio (speech synthesis)
     06 practice timer
     07 cue-card generator
     08 word counter
     09 footer year
   ========================================================================== */
(function () {
  "use strict";

  /* 01 helpers ----------------------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const normalize = (value) =>
    String(value)
      .toLowerCase()
      .replace(/[£$€]/g, "")
      .replace(/,/g, "")
      .replace(/[–—]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.!?]+$/, "");

  /* 02 navigation -------------------------------------------------------- */
  const navToggle = $(".nav-toggle");
  const navLinks = $("#nav-links");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const open = navLinks.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    navLinks.addEventListener("click", (e) => {
      if (e.target.closest("a")) navLinks.classList.remove("is-open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navLinks.classList.contains("is-open")) {
        navLinks.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* 03 tabs -------------------------------------------------------------- */
  $$("[data-tabs]").forEach((tabs) => {
    const buttons = $$('[role="tab"]', tabs);
    const panels = $$('[role="tabpanel"]', tabs);
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        buttons.forEach((b) => {
          const active = b === btn;
          b.setAttribute("aria-selected", String(active));
          b.tabIndex = active ? 0 : -1;
        });
        panels.forEach((panel) => {
          panel.hidden = panel.id !== btn.getAttribute("aria-controls");
        });
      });
    });
  });

  /* 04 exercise checking -------------------------------------------------- */
  const readingBand = (raw) => {
    const table = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5],
      [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]];
    for (const [min, band] of table) if (raw >= min) return band;
    return 2;
  };

  $$("[data-check]").forEach((form) => {
    const questions = $$(".q", form);
    const resultBox = $("[data-result]", form);
    const scoreEl = $("[data-result-score]", form);
    const textEl = $("[data-result-text]", form);
    const answeredEl = $("[data-answered]");

    const isAnswered = (q) => {
      const radio = q.querySelector('input[type="radio"]:checked');
      const field = q.querySelector('input[type="text"], input[type="number"], select');
      return Boolean(radio) || Boolean(field && field.value.trim() !== "");
    };
    const updateAnswered = () => {
      if (!answeredEl) return;
      const count = questions.filter(isAnswered).length;
      answeredEl.textContent = count + " / " + questions.length + " answered";
    };
    form.addEventListener("change", updateAnswered);
    form.addEventListener("input", updateAnswered);
    updateAnswered();

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let correct = 0;
      let answered = 0;

      questions.forEach((q) => {
        const accepted = (q.dataset.answer || "").split("|").map(normalize);
        const radio = q.querySelector('input[type="radio"]:checked');
        const field = q.querySelector('input[type="text"], input[type="number"], select');
        const raw = radio ? radio.value : field ? field.value : "";
        const value = normalize(raw);
        const isAnswered = value !== "";
        const isCorrect = isAnswered && accepted.includes(value);

        if (isAnswered) answered += 1;
        if (isCorrect) correct += 1;

        q.classList.toggle("is-correct", isCorrect);
        q.classList.toggle("is-wrong", isAnswered && !isCorrect);

        const explain = q.querySelector(".explain");
        if (explain) explain.hidden = !isAnswered;
      });

      if (resultBox && scoreEl) {
        const pct = Math.round((correct / questions.length) * 100);
        scoreEl.textContent = correct + " / " + questions.length;
        resultBox.hidden = false;
        resultBox.classList.toggle("is-good", pct >= 80);
        resultBox.classList.toggle("is-low", pct < 50);
        if (textEl) {
          if (form.dataset.band === "reading") {
            textEl.textContent =
              "Estimated band " + readingBand(correct).toFixed(1) + " · " + pct + "% correct";
          } else {
            textEl.textContent =
              pct >= 80
                ? "Excellent – you're ready to move on."
                : pct >= 50
                ? "Good start – read the explanations and try again."
                : "Keep practising – review the notes above, then retry.";
          }
        }
      }
    });

    form.addEventListener("reset", () => {
      window.setTimeout(() => {
        questions.forEach((q) => {
          q.classList.remove("is-correct", "is-wrong");
          const explain = q.querySelector(".explain");
          if (explain) explain.hidden = true;
        });
        if (resultBox) resultBox.hidden = true;
      }, 0);
    });
  });

  /* 05 transcripts & audio ------------------------------------------------ */
  $$("[data-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.toggle);
      if (!target) return;
      const willShow = target.hidden;
      target.hidden = !willShow;
      btn.setAttribute("aria-expanded", String(willShow));
      btn.textContent = willShow ? "Hide transcript" : "Show transcript";
    });
  });

  const canSpeak = "speechSynthesis" in window;

  $$("[data-speak]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.speak);
      if (!target) return;
      if (!canSpeak) {
        btn.textContent = "Audio not supported here";
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        target.textContent.replace(/\s+/g, " ").trim()
      );
      utterance.lang = "en-GB";
      utterance.rate = 0.95;
      const original = btn.dataset.label || btn.textContent;
      btn.dataset.label = original;
      utterance.onend = () => { btn.textContent = original; };
      utterance.onerror = () => { btn.textContent = original; };
      btn.textContent = "⏹ Stop & replay";
      window.speechSynthesis.speak(utterance);
    });
  });

  /* 06 practice timer ----------------------------------------------------- */
  $$("[data-timer]").forEach((timer) => {
    const display = $("[data-timer-display]", timer);
    const startBtn = $("[data-timer-start]", timer);
    const resetBtn = $("[data-timer-reset]", timer);
    if (!display || !startBtn) return;

    let total = 120;
    let remaining = 120;
    let interval = null;

    const render = () => {
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      display.textContent = m + ":" + String(s).padStart(2, "0");
    };

    const stop = () => {
      if (interval) window.clearInterval(interval);
      interval = null;
      startBtn.textContent = "Start";
    };

    const tick = () => {
      remaining -= 1;
      render();
      if (remaining <= 0) {
        stop();
        display.classList.add("is-done");
        display.textContent = "Time's up!";
      }
    };

    startBtn.addEventListener("click", () => {
      if (interval) { stop(); return; }
      if (remaining <= 0) {
        remaining = total;
        display.classList.remove("is-done");
        render();
      }
      interval = window.setInterval(tick, 1000);
      startBtn.textContent = "Pause";
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        stop();
        remaining = total;
        display.classList.remove("is-done");
        render();
      });
    }

    $$("[data-preset-seconds]", timer).forEach((preset) => {
      preset.addEventListener("click", () => {
        stop();
        total = Number(preset.dataset.presetSeconds) || 120;
        remaining = total;
        display.classList.remove("is-done");
        render();
      });
    });

    render();
  });

  /* 06b countdown timer (mock test) ---------------------------------------- */
  $$("[data-countdown]").forEach((widget) => {
    const display = $("[data-countdown-display]", widget);
    const startBtn = $("[data-countdown-start]", widget);
    const resetBtn = $("[data-countdown-reset]", widget);
    if (!display) return;

    const total = (Number(widget.dataset.minutes) || 60) * 60;
    let remaining = total;
    let interval = null;

    const render = () => {
      if (remaining <= 0) {
        display.textContent = "Time's up";
        display.classList.add("is-done");
        display.classList.remove("is-warning");
        return;
      }
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      display.textContent = m + ":" + String(s).padStart(2, "0");
      display.classList.toggle("is-warning", remaining <= 300);
      display.classList.remove("is-done");
    };

    const stop = () => {
      if (interval) window.clearInterval(interval);
      interval = null;
      if (startBtn) startBtn.textContent = "Start";
    };

    if (startBtn) {
      startBtn.addEventListener("click", () => {
        if (interval) { stop(); return; }
        if (remaining <= 0) remaining = total;
        render();
        interval = window.setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) { remaining = 0; render(); stop(); return; }
          render();
        }, 1000);
        startBtn.textContent = "Pause";
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        stop();
        remaining = total;
        render();
      });
    }

    render();
  });

  /* 07 cue-card generator -------------------------------------------------- */
  const cueTitle = $("[data-cue-title]");
  const cuePoints = $("[data-cue-points]");
  const cueNext = $("[data-cue-next]");
  if (cueTitle && cuePoints && cueNext) {
    const cards = [
      {
        title: "Describe a skill you learned recently.",
        points: ["what the skill was", "how you learned it", "how long it took", "and explain how you felt when you learned it"],
      },
      {
        title: "Describe a place you like to visit.",
        points: ["where it is", "how often you go there", "what you do there", "and explain why you like it"],
      },
      {
        title: "Describe a person who influenced you.",
        points: ["who they are", "how you met them", "what they did", "and explain why they matter to you"],
      },
      {
        title: "Describe a memorable journey.",
        points: ["where you went", "how you travelled", "what happened", "and explain why it was memorable"],
      },
      {
        title: "Describe a piece of technology you use every day.",
        points: ["what it is", "when you got it", "how you use it", "and explain how it changed your habits"],
      },
    ];
    let last = -1;

    cueNext.addEventListener("click", () => {
      let index = Math.floor(Math.random() * cards.length);
      while (cards.length > 1 && index === last) index = Math.floor(Math.random() * cards.length);
      last = index;
      const card = cards[index];
      cueTitle.textContent = card.title;
      cuePoints.innerHTML = card.points.map((p) => "<li>" + p + "</li>").join("");
    });
  }

  /* 08 word counter -------------------------------------------------------- */
  $$("[data-word-input]").forEach((input) => {
    const scope = input.closest(".card") || document;
    const wordsEl = $("[data-word-count]", scope);
    const charsEl = $("[data-char-count]", scope);
    const sentencesEl = $("[data-sentence-count]", scope);

    const update = () => {
      const text = input.value;
      const words = text.trim() ? text.trim().split(/\s+/).filter(Boolean) : [];
      const sentences = text.split(/[.!?]+/).filter((s) => s.trim()).length;
      if (wordsEl) wordsEl.textContent = words.length;
      if (charsEl) charsEl.textContent = text.length;
      if (sentencesEl) sentencesEl.textContent = sentences;
    };

    input.addEventListener("input", update);
    update();
  });

  /* 09 footer year --------------------------------------------------------- */
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
})();
