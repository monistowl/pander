# Pander

A Chrome extension that scores posts on X.com using the [Pangram](https://pangram.com) AI-detection API and optionally filters them by score.

## Features

- **Score badge** on every scanned post showing its Pangram AI score (0 = human, 100 = AI) and confidence level
- **On-demand scanning** — click *Scan page* in the popup to score visible posts without burning credits continuously
- **Continuous mode** — optionally auto-score new posts as X loads them
- **Filter by range** — set a min/max score threshold; posts outside it are hidden once scored (posts remain visible while a result is pending)

## Setup

1. Get an API key from [pangram.com](https://pangram.com)
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select this folder
3. Click the Pander toolbar icon, paste your API key, and save

## Usage

| Control | Effect |
|---|---|
| **Scan page** | Score all currently visible posts |
| **Continuous mode** | Auto-score posts as they appear while scrolling |
| **Filter posts by score** | Hide posts whose score falls outside the min/max range |
| **Min / Max sliders** | Set the score range to show (0 = human, 100 = AI) |

## Score colours

| Colour | Range | Meaning |
|---|---|---|
| Green | 0–39 | Likely human-written |
| Amber | 40–69 | Mixed / uncertain |
| Red | 70–100 | Likely AI-generated |
