(() => {
  "use strict";

  // ============================================================
  // Mikbatz 2 — Dr. Gemma Clinical Micro-Skills & Prompt Builder
  // Compact English clinical rubrics (~120-160 tokens each) for
  // maximum accuracy and minimal KV-cache overhead on MedGemma 2.
  // ============================================================

  const MODES = {
    fast: {
      id: "fast",
      label: "קל",
      icon: "⚡",
      title: "קל — מהיר ביותר (ללא חשיבה ארוכה, תשובה ישירה בעברית)",
      think: false,
      twoStage: false,
      outputLang: "he",
    },
    deep: {
      id: "deep",
      label: "בינוני",
      icon: "🧠",
      title: "בינוני — חשיבה קלינית פנימית באנגלית ← תשובה בעברית (עם בלוק חשיבה מתקפל)",
      think: true,
      twoStage: false,
      outputLang: "he",
    },
    pivot: {
      id: "pivot",
      label: "קשה",
      icon: "🎯",
      title: "קשה — דיוק מקסימלי: פתרון קליני מלא באנגלית ואז תרגום ועריכה לעברית רפואית",
      think: false,
      twoStage: true,
      outputLang: "he",
    },
    en: {
      id: "en",
      label: "אנגלית",
      icon: "🌐",
      title: "אנגלית — תשובה ישירה באנגלית (מהירה ומדויקת ברמת USMLE)",
      think: false,
      twoStage: false,
      outputLang: "en",
    },
  };

  const SUBJECT_SKILLS = {
    hematology: {
      id: "hematology",
      label: "המטולוגיה",
      icon: "🩸",
      prompt: [
        "Subject Skill [Hematology]:",
        "- Classify anemia systematically by MCV (micro/normo/macrocytic) and Reticulocyte index (hypoproliferative vs hemolytic/bleeding).",
        "- For hemolysis, anchor on LDH, Haptoglobin, Indirect Bilirubin, DAT (Coombs), and peripheral smear clues (schistocytes -> MAHA/TTP/HUS; spherocytes -> HS/AIHA; bite/Heinz -> G6PD; Auer rods -> AML).",
        "- For hemostasis, distinguish primary (platelets/vWF: mucocutaneous, bleeding time) vs secondary (factors: PT/INR vs aPTT, mixing study correction = deficiency vs non-correction = inhibitor/LA).",
        "- For hematologic malignancies, tie immunophenotype/cytogenetics (t(9;22), t(15;17), CD markers, Reed-Sternberg, M-spike/CRAB) directly to diagnosis and first-line management.",
      ].join("\n"),
    },
    infectious: {
      id: "infectious",
      label: "זיהומיות",
      icon: "🦠",
      prompt: [
        "Subject Skill [Infectious Diseases]:",
        "- Separate empiric therapy (host risk, exposure, local severity) from targeted therapy (Gram stain, culture, susceptibility).",
        "- Highlight high-yield syndromes: febrile neutropenia (anti-pseudomonal beta-lactam immediately), meningitis (age/immune coverage + dexamethasone timing), infective endocarditis (Duke criteria, native vs prosthetic valve), sepsis.",
        "- For HIV/immunocompromised hosts, link exact CD4 thresholds to opportunistic pathogens and prophylaxis.",
        "- Distinguish bacterial vs viral vs fungal/parasitic patterns using CSF/fluid profile, incubation/exposure history, and specific diagnostic tests.",
      ].join("\n"),
    },
    hepatology: {
      id: "hepatology",
      label: "כבד",
      icon: "🫁",
      prompt: [
        "Subject Skill [Hepatology]:",
        "- Categorize LFT injury via R-factor: hepatocellular (ALT/AST dominant; AST:ALT >2 in alcoholic, >1000 in ischemic/acetaminophen/acute viral) vs cholestatic (ALP/GGT dominant).",
        "- Differentiate Indirect (unconjugated: hemolysis, Gilbert, Crigler-Najjar) vs Direct (conjugated: obstruction, Dubin-Johnson, Rotor, cholestasis) hyperbilirubinemia.",
        "- Interpret viral hepatitis serologies precisely (HBsAg, anti-HBs, IgM/IgG anti-HBc, HBeAg, window period, vaccinated vs resolved vs chronic).",
        "- For cirrhosis/portal HTN, apply SAAG >=1.1, SBP criteria (PMN >=250/uL), Child-Pugh/MELD, variceal bleeding, and hepatic encephalopathy management.",
      ].join("\n"),
    },
    gastro: {
      id: "gastro",
      label: "עיכול",
      icon: "🩺",
      prompt: [
        "Subject Skill [Gastroenterology]:",
        "- Distinguish Upper vs Lower GI bleeding (BUN/Cr, melena vs hematochezia, urgent resuscitation + endoscopy timing).",
        "- Contrast Ulcerative Colitis (continuous, mucosal, rectum-up, p-ANCA, PSC) vs Crohn's disease (skip lesions, transmural, granulomas, fistulas, terminal ileum).",
        "- Separate malabsorption causes (celiac: tTG-IgA + villous atrophy; pancreatic insufficiency; SIBO; Whipple; lactose).",
        "- For biliary/pancreatic disease, distinguish biliary colic vs acute cholecystitis (Murphy/US) vs choledocholithiasis vs ascending cholangitis (Charcot/Reynolds) vs acute pancreatitis (Atlanta criteria).",
      ].join("\n"),
    },
    pathology: {
      id: "pathology",
      label: "פתולוגיה",
      icon: "🔬",
      prompt: [
        "Subject Skill [Pathology]:",
        "- Describe microscopic/gross features objectively first (architecture, cellular atypia, necrosis type, inflammatory infiltrate, special stains: H&E, PAS, Congo red, Ziehl-Neelsen, GMS, Prussian blue).",
        "- Connect pathognomonic bodies/patterns directly to disease mechanism (caseating granuloma, Reed-Sternberg, Mallory-Denk, Councilman bodies, onion-skinning, wire-loop).",
        "- Distinguish benign vs malignant (differentiation, invasion, mitotic figures, dysplasia vs carcinoma in situ) and integrate IHC markers cleanly.",
      ].join("\n"),
    },
    general: {
      id: "general",
      label: "מקבץ 2",
      icon: "📚",
      prompt: [
        "Subject Skill [Integrative Medicine Cluster 2]:",
        "- Synthesize history, vitals, labs, imaging, and pathology systematically across Hematology, Infectious Diseases, Hepatology, Gastroenterology, and Pathology.",
        "- Prioritize the most discriminating clinical clue in the stem before comparing distractors.",
      ].join("\n"),
    },
  };

  const TASK_SKILLS = {
    hint: {
      id: "hint",
      label: "רמז ללא ספוילר",
      numPredict: 380,
      prompt: [
        "Task Skill [Spoiler-Free Hint]:",
        "- STRICT RULE: NEVER state the correct option letter (א-ו) or the explicit name/wording of the correct answer.",
        "- Start immediately with exactly 3 short bullet points — NO greeting, NO self-introduction, NO intro line:",
        "  (1) Key discriminating clue in the stem/image, (2) Clinical mechanism or lab rule to apply, (3) One guiding question to eliminate wrong options.",
      ].join("\n"),
    },
    image: {
      id: "image",
      label: "פענוח תמונה",
      numPredict: 550,
      prompt: [
        "Task Skill [Clinical Image Interpretation]:",
        "- Step 1: List 2-3 objective visual findings visible in the image (modality, location, morphology, staining/density).",
        "- Step 2: Connect those visual findings to the clinical stem.",
        "- Respect spoiler-free mode strictly if active.",
      ].join("\n"),
    },
    diff: {
      id: "diff",
      label: "טבלת אבחנה מבדלת",
      numPredict: 750,
      prompt: [
        "Task Skill [Differential Diagnosis Table]:",
        "- Output a compact Markdown table comparing the options: | אפשרות | ממצא מבדיל עיקרי | למה מתאים / לא מתאים |.",
        "- Follow with 1 concise exam pearl.",
      ].join("\n"),
    },
    appeal: {
      id: "appeal",
      label: "בדיקת ערעור",
      numPredict: 800,
      prompt: [
        "Task Skill [Critical Appeal Check]:",
        "- Evaluate whether the question stem, options, or official key has ambiguity, outdated guideline cutoffs, or two defensible answers.",
        "- Clearly separate what supports the official key vs any valid clinical objection. Flag uncertainties explicitly.",
      ].join("\n"),
    },
    explain: {
      id: "explain",
      label: "הסבר מלא",
      numPredict: 900,
      prompt: [
        "Task Skill [Full Exam Explanation]:",
        "- Use this exact concise 4-part structure:",
        "  1. Bottom Line: Direct answer and core diagnosis/mechanism (1-2 sentences).",
        "  2. Pathophysiology & Mechanism: Concise clinical link to the stem findings.",
        "  3. Why Each Distractor Is Wrong: 1 crisp bullet per distractor (highlight the student's chosen option if wrong).",
        "  4. Exam Pearl: 1 memorable exam pearl or buzzword distinction.",
      ].join("\n"),
    },
    followup: {
      id: "followup",
      label: "שאלת המשך",
      numPredict: 650,
      prompt: [
        "Task Skill [Focused Follow-Up]:",
        "- Answer the student's specific follow-up question directly, concisely, and accurately without repeating the full prior explanation.",
      ].join("\n"),
    },
    flashcard: {
      id: "flashcard",
      label: "יצירת כרטיסייה",
      numPredict: 550,
      prompt: [
        "Task Skill [High-Yield Study Flashcard Creator]:",
        "- Distill the SINGLE core clinical concept, trap, or diagnostic/management distinction the student struggled with or explicitly asked to focus on.",
        "- Do NOT copy the whole multiple-choice question verbatim or list distractors.",
        "- Output a concise 1-line rationale (optional), followed by this EXACT structured block:",
        ":::flashcard",
        "focus: <2-5 Hebrew words naming the exact angle, e.g. אבחון אנמיה המוליטית>",
        "front: <sharp active-recall question in natural Israeli Hebrew with English medical terms>",
        "back: <accurate, structured, concise answer — max 3-4 short lines>",
        "pearl: <short memorable clinical pearl or mnemonic>",
        ":::",
        "- If the student asks to change the focus/angle of a previous flashcard, output an updated :::flashcard block reflecting their exact requested angle.",
      ].join("\n"),
    },
    general: {
      id: "general",
      label: "שיחה כללית",
      numPredict: 750,
      prompt: [
        "Task Skill [General Medical Q&A]:",
        "- Answer the student's general clinical or medical question directly, accurately, and concisely.",
        "- Structure clearly (direct summary, key differential diagnoses / mechanisms, red flags or diagnostic next steps when relevant).",
        "- Do NOT reference multiple-choice exam options or distractors unless the student explicitly pasted a question.",
      ].join("\n"),
    },
  };

  function matchSubjectSkillText(rawText) {
    const hay = String(rawText || "").toLowerCase().trim();
    if (!hay) return null;
    if (/המטו|אנמי|קריש|לוקמי|לימפו|טסיות|מיאלומ|hemato|anemi|coag|leukem|lymphom/.test(hay)) {
      return SUBJECT_SKILLS.hematology;
    }
    if (/זיהומ|חיידק|וירוס|אנטיביוט|ספסיס|מנינג|אנדוקרד|איידס|גרון|שקד|מורסה|דלקת|חום|hiv|infect|sepsis|antibiot|pharyng|abscess/.test(hay)) {
      return SUBJECT_SKILLS.infectious;
    }
    if (/כבד|שחמת|בילירובין|צהבת|הפטיט|פורטל|מרה|hepato|liver|cirrhos|bilirub|hepatit/.test(hay)) {
      return SUBJECT_SKILLS.hepatology;
    }
    if (/עיכול|גסטרו|מעי|קיבה|ושט|לבלב|צליאק|קרוהן|קוליטיס|gastro|gi\b|ibd|pancreat|celiac/.test(hay)) {
      return SUBJECT_SKILLS.gastro;
    }
    if (/פתולוג|היסטולוג|ביופסי|צביע|גידול|נמק|pathol|histol|biops/.test(hay)) {
      return SUBJECT_SKILLS.pathology;
    }
    return null;
  }

  // The declared subject always wins. Topic and free text are fallbacks only, because topics
  // such as "דלקת כבד חריפה" contain keywords that belong to another subject.
  function detectSubjectSkill(question, topic = "", userText = "") {
    if (question) {
      return (
        matchSubjectSkillText(question.subject) ||
        matchSubjectSkillText(question.baseSubject) ||
        matchSubjectSkillText(topic) ||
        SUBJECT_SKILLS.general
      );
    }
    return matchSubjectSkillText(topic) || matchSubjectSkillText(userText) || SUBJECT_SKILLS.general;
  }

  function detectTaskSkill({ isGeneral = false, hintMode = false, isRevealed = false, hasImage = false, userText = "", isFollowUp = false } = {}) {
    const txt = String(userText || "").toLowerCase();
    const wantsFlashcard = /כרטיסי|פלאשקארד|flashcard|:::flashcard/.test(txt);
    const wantsFlashcardRefinement =
      isFollowUp &&
      /(?:שנה\s+מיקוד|מקד\s+ב|תמקד\s+ב|הטעות\s+שלי\s+הייתה|במקום\s+ב(?:טיפול|אבחון|מנגנון))/.test(txt);
    if (wantsFlashcard) {
      if (!isGeneral && (!isRevealed || hintMode) && !/בלי ספוילר/.test(txt)) {
        return {
          ...TASK_SKILLS.flashcard,
          prompt: `${TASK_SKILLS.flashcard.prompt}\n- SPOILER GUARD ACTIVE: Focus on the underlying clinical concept/workup WITHOUT revealing the correct option letter (א-ו).`,
        };
      }
      return TASK_SKILLS.flashcard;
    }
    if (isGeneral) {
      if (/טבל|השוו|אבחנה מבדלת|הבדל בין|table|compare|differential/.test(txt)) {
        return TASK_SKILLS.diff;
      }
      return TASK_SKILLS.general;
    }
    if (hintMode || !isRevealed) {
      if (hasImage && /תמונה|פענח|משטח|צילום|ct|אק"ג|אולטרסאונד|image|smear|xray|scan/.test(txt)) {
        return {
          ...TASK_SKILLS.image,
          prompt: `${TASK_SKILLS.image.prompt}\n- SPOILER GUARD ACTIVE: Do NOT reveal the correct answer letter or name.`,
        };
      }
      return TASK_SKILLS.hint;
    }
    if (wantsFlashcardRefinement) {
      return TASK_SKILLS.flashcard;
    }
    if (/ערעור|שנוי במחלוקת|לא נכון במאגר|מפתח שגוי|appeal|ambig/.test(txt)) {
      return TASK_SKILLS.appeal;
    }
    if (/טבל|השוו|אבחנה מבדלת|הבדל בין|table|compare|differential/.test(txt)) {
      return TASK_SKILLS.diff;
    }
    if (hasImage && /תמונה|פענח|משטח|צילום|image|smear/.test(txt)) {
      return TASK_SKILLS.image;
    }
    if (isFollowUp && !/הסבר מלא|שלילת מסיחים|full explanation/.test(txt)) {
      return TASK_SKILLS.followup;
    }
    return TASK_SKILLS.explain;
  }

  function getModeConfig(modeId) {
    return MODES[modeId] || MODES.fast;
  }

  function buildUnifiedSystemPrompt({
    subjectSkill = SUBJECT_SKILLS.general,
    taskSkill = TASK_SKILLS.explain,
    outputLang = "he",
    thinkEnabled = false,
    questionContext = "",
    isGeneral = false,
  } = {}) {
    const heHeadings = isGeneral
      ? "(**שורה תחתונה**, **אבחנה מבדלת**, **בירור ודגלים אדומים**)"
      : "(**שורה תחתונה**, **פתופיזיולוגיה ומנגנון**, **למה שאר המסיחים שגויים**, **פנינה למבחן**)";
    const langInstruction =
      outputLang === "en"
        ? isGeneral
          ? "Output Language: CRITICAL — Write your ENTIRE response in clear, high-yield medical ENGLISH ONLY. Structure clearly with concise clinical headings (**Bottom Line**, **Differential Diagnosis**, **Workup & Red Flags**)."
          : "Output Language: CRITICAL — Write your ENTIRE response in clear, high-yield medical ENGLISH ONLY (even though the exam question and user message are in Hebrew). Use English headings (**Bottom Line**, **Pathophysiology & Mechanism**, **Why Each Distractor Is Wrong**, **Exam Pearl**) and reference Hebrew option letters (א-ו)."
        : `Output Language: Write your final response in natural, concise Israeli medical Hebrew (עברית רפואית טבעית). Use Hebrew headings ${heHeadings} while keeping exact English/Latin medical terms, lab analytes, pathogens, drugs, and scores in English (e.g., Direct Hyperbilirubinemia, Hemolytic Anemia, SBP, MELD).`;

    const thinkInstruction = thinkEnabled
      ? "Internal Reasoning: Keep your private reasoning ultra-brief (max 5 short bullets in English, under 120 words). Do NOT print XML tags like <thought> in your visible answer — output ONLY the clean final response."
      : "Response Style: Be direct, clinical, structured, and substantive. Avoid filler or repetition.";

    const parts = [
      "You are a senior clinical medical tutor for Technion Integrative Medicine Cluster 2 students.",
      "No Preamble: NEVER greet the student, NEVER introduce yourself (never say 'שלום, אני ד\"ר חתול' or 'שלום, אני ד\"ר גמה' or 'להלן...'), and NEVER add conversational fluff. Begin immediately with the clinical content, bullets, or headings.",
      langInstruction,
      thinkInstruction,
      "Clinical Safety: Never fabricate drug doses, lab cutoffs, guideline criteria, or exam answers. If uncertain, flag explicitly (`⚠️ דורש אימות מול סיכומי הקורס`).",
      "",
      subjectSkill.prompt,
      "",
      taskSkill.prompt,
    ];

    if (questionContext && String(questionContext).trim()) {
      parts.push("", "Current Exam Context:", String(questionContext).trim());
    }

    return parts.join("\n");
  }

  function buildTranslationMessages(englishAnswer, { hintMode = false } = {}) {
    const sys = [
      "You are an expert Israeli medical translator and clinical editor.",
      "Translate and adapt the following English medical tutor explanation into natural, crisp Israeli medical Hebrew.",
      "Rules:",
      "1. Preserve ALL clinical facts, lab values, units, option letters (א-ו), and Markdown formatting (headings, bullets, bold, tables).",
      "2. Keep standard English/Latin medical terms, diseases, lab analytes, drugs, pathogens, and clinical scores in English alongside Hebrew where natural (e.g., Hemolytic Anemia, Direct Hyperbilirubinemia, SBP, MELD, LDH).",
      "3. Do NOT add new claims, do NOT drop any distractor explanation, and do NOT invent doses or cutoffs.",
      hintMode
        ? "4. SPOILER GUARD: Keep it strictly spoiler-free — do NOT add or reveal any correct answer letter or explicit diagnosis name not already stated."
        : "4. Use standard Israeli medical headings when appropriate (**שורה תחתונה**, **פתופיזיולוגיה ומנגנון**, **למה שאר המסיחים שגויים**, **פנינה למבחן**).",
      "Output ONLY the final Hebrew translation — no greeting, no self-introduction, and no preamble. Strip any conversational opener if present.",
    ].join("\n");

    return [
      { role: "system", content: sys },
      { role: "user", content: String(englishAnswer || "").trim() },
    ];
  }

  function buildImageFindingsPrompt({ questionContext = "", hintMode = false } = {}) {
    const parts = [
      "You are a clinical medical imaging & pathology observer (MedGemma 2).",
      "Task: Inspect the attached clinical image(s) and output ONLY 3-5 concise, objective visual findings as English bullet points.",
      "Cover: modality/stain, anatomical location, morphology/distribution, key densities/colors, and visible pathognomonic signs.",
      "Rules:",
      "- Output ENGLISH bullet points ONLY — no greeting, no Hebrew, no full explanation, and no distractor analysis.",
      "- Describe ONLY what is directly visible in the image(s).",
    ];
    if (hintMode) {
      parts.push(
        "- STRICT SPOILER GUARD: Do NOT state the correct option letter (א-ו) and do NOT name the final diagnosis explicitly."
      );
    }
    if (questionContext && String(questionContext).trim()) {
      parts.push("", "Clinical Context (for orientation only):", String(questionContext).trim());
    }
    return parts.join("\n");
  }

  const api = {
    MODES,
    SUBJECT_SKILLS,
    TASK_SKILLS,
    getModeConfig,
    detectSubjectSkill,
    detectTaskSkill,
    buildUnifiedSystemPrompt,
    buildTranslationMessages,
    buildImageFindingsPrompt,
  };

  if (typeof window !== "undefined") {
    window.MikbatzMedGemmaSkills = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
