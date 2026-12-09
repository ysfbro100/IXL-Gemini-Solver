# Editable Chrome Extensions

Two separate Manifest V3 Chrome extensions:

- `IXL_Gemini_Automation/` — captures the active tab, asks Gemini for the answer, copies it, and can fill a visible text-answer field. It never presses Enter or submits.
- `EduPage_Gemini_Study_Helper/` — captures multiple-choice questions, asks Gemini for the question and choices, and presents a reviewable recommendation.

Both now default to the Gemini API model ID `gemini-3.5-flash`; use Settings to specify another model ID available to your API key. API keys are stored in Chrome local extension storage.

To customize a hotkey, open either extension's Settings and choose **Change hotkey**. Chrome manages extension shortcuts at `chrome://extensions/shortcuts`; select the extension and assign a shortcut to its command. Default shortcuts are IXL `Ctrl+Shift+S` (capture/fill), IXL `Ctrl+Shift+F` (fill saved response), and EduPage `Ctrl+Shift+E` (capture/analyze).

Load each folder independently through `chrome://extensions` with Developer mode enabled. Both helpers are for learning/support and do not submit school assessments automatically.
