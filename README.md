# Editable Chrome Extensions

Two separate Manifest V3 Chrome extensions:

- `IXL_Gemini_Automation/` — captures the active tab, asks Gemini for the answer, copies it, and can fill a visible text-answer field. It never presses Enter or submits.
- `EduPage_Gemini_Study_Helper/` — captures multiple-choice questions, asks Gemini for the question and choices, and presents a reviewable recommendation.

API keys are stored only in Chrome local extension storage. Load each folder independently through `chrome://extensions` with Developer mode enabled.

Both helpers are for learning/support. They do not submit school assessments automatically.
