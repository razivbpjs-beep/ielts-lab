/* ==========================================================================
   IELTS Lab – main.js
   Progressive enhancement only: every page still works without it.
     01 helpers
     02 navigation
     03 tabs
     04 exercise checking
     05 transcripts & audio (speech synthesis)
     06 practice timer
     06b countdown timer (mock test)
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
    const setMenu = (open) => {
      navLinks.classList.toggle("is-open", open);
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    navToggle.addEventListener("click", () =>
      setMenu(!navLinks.classList.contains("is-open"))
    );
    navLinks.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("click", (e) => {
      if (navLinks.classList.contains("is-open") && !e.target.closest(".nav")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setMenu(false);
    });
  }

  /* 03 tabs -------------------------------------------------------------- */
  $$("[data-tabs]").forEach((tabs) => {
    const buttons = $$('[role="tab"]', tabs);
    const panels = $$('[role="tabpanel"]', tabs);

    const select = (btn) => {
      buttons.forEach((b) => {
        const active = b === btn;
        b.setAttribute("aria-selected", String(active));
        b.tabIndex = active ? 0 : -1;
      });
      panels.forEach((panel) => {
        panel.hidden = panel.id !== btn.getAttribute("aria-controls");
      });
    };

    buttons.forEach((btn) => btn.addEventListener("click", () => select(btn)));

    const list = $(".tabs__list", tabs);
    if (list) {
      list.addEventListener("keydown", (e) => {
        const i = buttons.indexOf(document.activeElement);
        if (i === -1) return;
        let next = null;
        if (e.key === "ArrowRight") next = (i + 1) % buttons.length;
        else if (e.key === "ArrowLeft") next = (i - 1 + buttons.length) % buttons.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = buttons.length - 1;
        if (next !== null) {
          e.preventDefault();
          buttons[next].focus();
          select(buttons[next]);
        }
      });
    }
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
    if (resultBox) resultBox.setAttribute("aria-live", "polite");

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
    form.addEventListener("reset", () => window.setTimeout(updateAnswered, 0));
    updateAnswered();

    // If an answer changes after checking, clear the stale marking.
    questions.forEach((q) => {
      const clear = () => {
        if (!q.classList.contains("is-correct") && !q.classList.contains("is-wrong")) return;
        q.classList.remove("is-correct", "is-wrong");
        const explain = q.querySelector(".explain");
        if (explain) explain.hidden = true;
        if (resultBox) resultBox.hidden = true;
      };
      q.addEventListener("change", clear);
      q.addEventListener("input", clear);
    });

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
        const isFilled = value !== "";
        const isCorrect = isFilled && accepted.includes(value);

        if (isFilled) answered += 1;
        if (isCorrect) correct += 1;

        q.classList.toggle("is-correct", isCorrect);
        q.classList.toggle("is-wrong", isFilled && !isCorrect);

        const explain = q.querySelector(".explain");
        if (explain) explain.hidden = !isFilled;
      });

      if (resultBox && scoreEl) {
        const pct = Math.round((correct / questions.length) * 100);
        const unanswered = questions.length - answered;
        scoreEl.textContent = correct + " / " + questions.length;
        resultBox.hidden = false;
        resultBox.classList.toggle("is-good", pct >= 80);
        resultBox.classList.toggle("is-low", pct < 50);

        if (textEl) {
          if (form.dataset.band === "reading") {
            textEl.textContent =
              "Estimated band " + readingBand(correct).toFixed(1) + " · " + pct + "% correct";
          } else if (pct >= 80) {
            textEl.textContent = "Excellent – you're ready to move on.";
          } else if (pct >= 50) {
            textEl.textContent = "Good start – read the explanations and try again.";
          } else {
            textEl.textContent = "Keep practising – review the notes above, then retry.";
          }
          if (unanswered > 0) {
            textEl.textContent += " · " + unanswered + " left blank";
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
  let activeSpeak = null; // { btn, original }
  let speakKeepAlive = null;

  const stopSpeaking = () => {
    const current = activeSpeak;
    activeSpeak = null;
    if (speakKeepAlive) {
      window.clearInterval(speakKeepAlive);
      speakKeepAlive = null;
    }
    if (canSpeak) window.speechSynthesis.cancel();
    if (current) current.btn.textContent = current.original;
  };

  $$("[data-speak]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.speak);
      if (!target) return;

      // Clicking the active button stops playback.
      if (activeSpeak && activeSpeak.btn === btn) {
        stopSpeaking();
        return;
      }
      stopSpeaking();

      if (!canSpeak) {
        btn.textContent = "Audio not supported here";
        return;
      }

      const original = btn.textContent;
      const text = target.textContent.replace(/\s+/g, " ").trim();
      // Queue sentence by sentence: long single utterances are cut off in Chrome.
      const sentences = text.match(/[^.!?]+[.!?]*/g) || [text];
      activeSpeak = { btn, original };
      btn.textContent = "⏹ Stop";

      sentences.forEach((sentence, i) => {
        const utterance = new SpeechSynthesisUtterance(sentence.trim());
        utterance.lang = "en-GB";
        utterance.rate = 0.95;
        if (i === sentences.length - 1) {
          const done = () => {
            if (activeSpeak && activeSpeak.btn === btn) stopSpeaking();
          };
          utterance.onend = done;
          utterance.onerror = done;
        }
        window.speechSynthesis.speak(utterance);
      });

      // Chrome sometimes halts long speech; a pause/resume nudge keeps it going.
      speakKeepAlive = window.setInterval(() => {
        if (!window.speechSynthesis.speaking) return;
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }, 10000);
    });
  });

  /* 06 practice timer ----------------------------------------------------- */
  $$("[data-timer]").forEach((timer) => {
    const display = $("[data-timer-display]", timer);
    const startBtn = $("[data-timer-start]", timer);
    const resetBtn = $("[data-timer-reset]", timer);
    const presets = $$("[data-preset-seconds]", timer);
    if (!display || !startBtn) return;

    let total = 120;
    let remaining = 120;
    let interval = null;

    const render = () => {
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      display.textContent = m + ":" + String(s).padStart(2, "0");
    };
    const markPreset = () =>
      presets.forEach((p) =>
        p.classList.toggle("is-active", Number(p.dataset.presetSeconds) === total)
      );
    const stop = (label) => {
      if (interval) window.clearInterval(interval);
      interval = null;
      startBtn.textContent = label || "Start";
    };

    startBtn.addEventListener("click", () => {
      if (interval) {
        stop(remaining > 0 ? "Resume" : "Start");
        return;
      }
      if (remaining <= 0) {
        remaining = total;
        display.classList.remove("is-done");
        render();
      }
      interval = window.setInterval(() => {
        remaining -= 1;
        render();
        if (remaining <= 0) {
          stop("Start");
          display.classList.add("is-done");
          display.textContent = "Time's up!";
        }
      }, 1000);
      startBtn.textContent = "Pause";
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        stop("Start");
        remaining = total;
        display.classList.remove("is-done");
        render();
      });
    }

    presets.forEach((preset) => {
      preset.addEventListener("click", () => {
        stop("Start");
        total = Number(preset.dataset.presetSeconds) || 120;
        remaining = total;
        display.classList.remove("is-done");
        markPreset();
        render();
      });
    });

    render();
    markPreset();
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

    const stop = (label) => {
      if (interval) window.clearInterval(interval);
      interval = null;
      if (startBtn) startBtn.textContent = label || "Start";
    };

    if (startBtn) {
      startBtn.addEventListener("click", () => {
        if (interval) {
          stop(remaining > 0 ? "Resume" : "Start");
          return;
        }
        if (remaining <= 0) remaining = total;
        render();
        interval = window.setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            remaining = 0;
            render();
            stop("Start");
            return;
          }
          render();
        }, 1000);
        startBtn.textContent = "Pause";
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        stop("Start");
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
    // The page starts with card 0, so avoid repeating it on the first click.
    let last = 0;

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
