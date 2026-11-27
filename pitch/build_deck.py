#!/usr/bin/env python3
"""Build the BolKarar hackathon pitch deck as a 16:9 PDF."""

from pathlib import Path
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import landscape
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "pitch" / "BolKarar-Pitch-Deck.pdf"
PAGE = (960, 540)

INK = HexColor("#1c2635")
MUTED = HexColor("#797771")
ORANGE = HexColor("#df4c1a")
ORANGE_DARK = HexColor("#c53e10")
CANVAS = HexColor("#f8f6f2")
LINE = HexColor("#e7e3dc")
GREEN = HexColor("#168344")
PALE_ORANGE = HexColor("#fff0e7")
PALE_GREEN = HexColor("#eaf6ef")


def page_base(c, number, source="BolKarar project materials"):
    c.setFillColor(CANVAS)
    c.rect(0, 0, PAGE[0], PAGE[1], fill=1, stroke=0)
    c.setFillColor(ORANGE)
    c.rect(0, PAGE[1] - 8, PAGE[0], 8, fill=1, stroke=0)
    c.setStrokeColor(LINE)
    c.line(48, 35, PAGE[0] - 48, 35)
    c.setFont("Helvetica", 8)
    c.setFillColor(MUTED)
    c.drawString(48, 19, source)
    c.drawRightString(PAGE[0] - 48, 19, f"{number:02d}")


def title(c, text, kicker=None):
    if kicker:
        c.setFont("Helvetica-Bold", 10)
        c.setFillColor(ORANGE)
        c.drawString(48, 487, kicker.upper())
    c.setFont("Helvetica-Bold", 34)
    c.setFillColor(INK)
    c.drawString(48, 442, text)


def wrapped(c, text, x, y, width, size=17, color=INK, leading=None, bold=False):
    leading = leading or size * 1.35
    font = "Helvetica-Bold" if bold else "Helvetica"
    words = text.split()
    lines, current = [], ""
    for word in words:
        trial = f"{current} {word}".strip()
        if c.stringWidth(trial, font, size) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    c.setFont(font, size)
    c.setFillColor(color)
    for line in lines:
        c.drawString(x, y, line)
        y -= leading
    return y


def bullet_list(c, items, x, y, width, size=16, gap=19, color=INK):
    for item in items:
        c.setFillColor(ORANGE)
        c.circle(x + 5, y + 6, 4, fill=1, stroke=0)
        y = wrapped(c, item, x + 20, y, width - 20, size=size, color=color, leading=size * 1.25)
        y -= gap
    return y


def image_contain(c, path, x, y, w, h, border=True):
    image = ImageReader(str(path))
    iw, ih = image.getSize()
    scale = min(w / iw, h / ih)
    dw, dh = iw * scale, ih * scale
    dx, dy = x + (w - dw) / 2, y + (h - dh) / 2
    if border:
        c.setFillColor(white)
        c.setStrokeColor(LINE)
        c.roundRect(x - 7, y - 7, w + 14, h + 14, 12, fill=1, stroke=1)
    c.drawImage(image, dx, dy, dw, dh, preserveAspectRatio=True, mask="auto")


def label(c, text, x, y, fill=PALE_ORANGE, color=ORANGE):
    w = c.stringWidth(text, "Helvetica-Bold", 11) + 24
    c.setFillColor(fill)
    c.roundRect(x, y, w, 28, 8, fill=1, stroke=0)
    c.setFont("Helvetica-Bold", 11)
    c.setFillColor(color)
    c.drawString(x + 12, y + 9, text)
    return w


def card(c, x, y, w, h, heading, body, accent=ORANGE):
    c.setFillColor(white)
    c.setStrokeColor(LINE)
    c.roundRect(x, y, w, h, 12, fill=1, stroke=1)
    c.setFillColor(accent)
    c.rect(x, y + h - 7, w, 7, fill=1, stroke=0)
    c.setFont("Helvetica-Bold", 18)
    c.setFillColor(INK)
    c.drawString(x + 20, y + h - 42, heading)
    wrapped(c, body, x + 20, y + h - 70, w - 40, size=13, color=MUTED, leading=18)


def build():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(OUTPUT), pagesize=PAGE, pageCompression=1)
    c.setTitle("BolKarar Pitch Deck")
    c.setAuthor("BolKarar contributors")

    # 1 - Cover
    page_base(c, 1)
    c.setFillColor(ORANGE)
    c.roundRect(55, 392, 54, 58, 14, fill=1, stroke=0)
    c.setFillColor(white)
    c.setFont("Helvetica-Bold", 29)
    c.drawCentredString(82, 410, "B")
    c.setFont("Helvetica-Bold", 52)
    c.setFillColor(INK)
    c.drawString(55, 304, "BolKarar")
    c.setFont("Helvetica-Bold", 28)
    c.setFillColor(ORANGE)
    c.drawString(55, 259, "Your work. Your word.")
    wrapped(c, "A voice-first work-record wallet for India's informal workers.", 55, 205, 470, 19, MUTED, 27)
    label(c, "LIVELIHOODS + SMALL BUSINESS", 55, 123, PALE_GREEN, GREEN)
    c.setFont("Helvetica-Bold", 12)
    c.setFillColor(INK)
    c.drawString(55, 88, "bolkarar.web.app")
    image_contain(c, ROOT / "assets" / "voice-agreement.png", 555, 172, 360, 203)
    c.showPage()

    # 2 - Problem
    page_base(c, 2)
    title(c, "Work starts with a promise. Disputes start with memory.", "The problem")
    card(c, 48, 225, 260, 145, "Spoken terms", "Rate, hours, location and payday are agreed in conversation - then disappear.")
    card(c, 350, 225, 260, 145, "Moving balance", "Workdays, advances and partial payments make the amount due hard to reconstruct.")
    card(c, 652, 225, 260, 145, "Unequal records", "The person with better paperwork holds the stronger version of what happened.")
    c.setFont("Helvetica-Bold", 24)
    c.setFillColor(INK)
    c.drawCentredString(480, 150, "The missing product is a shared memory of the deal.")
    c.showPage()

    # 3 - User and wedge
    page_base(c, 3)
    title(c, "Start where informal work is arranged face to face.", "User and market wedge")
    c.setFont("Helvetica-Bold", 50)
    c.setFillColor(ORANGE)
    c.drawString(55, 330, "One phone")
    c.setFont("Helvetica-Bold", 50)
    c.setFillColor(INK)
    c.drawString(55, 265, "Two people")
    c.setFont("Helvetica-Bold", 50)
    c.drawString(55, 200, "One shared record")
    bullet_list(c, [
        "Initial users: painters, helpers, cleaners, drivers and small contractors.",
        "The first use case: a short daily-wage job with a clear rate and payday.",
        "Expansion comes from repeat agreements, work ledgers and payment history - not financial speculation.",
    ], 560, 352, 330, 15, 15)
    c.showPage()

    # 4 - Solution
    page_base(c, 4)
    title(c, "Speak the deal, review it together, keep the record.", "The solution")
    steps = [
        ("1", "Speak", "Worker and hirer give their versions in English or Hindi."),
        ("2", "Resolve", "AI extracts terms and asks about missing or conflicting details."),
        ("3", "Confirm", "Both people review the same fixed terms and accept independently."),
        ("4", "Track", "Work, advances and payments become an append-only timeline."),
    ]
    for i, (num, head, body) in enumerate(steps):
        x = 48 + i * 222
        c.setFillColor(ORANGE)
        c.circle(x + 25, 330, 25, fill=1, stroke=0)
        c.setFont("Helvetica-Bold", 19)
        c.setFillColor(white)
        c.drawCentredString(x + 25, 323, num)
        c.setFont("Helvetica-Bold", 22)
        c.setFillColor(INK)
        c.drawString(x, 275, head)
        wrapped(c, body, x, 240, 180, 14, MUTED, 20)
        if i < len(steps) - 1:
            c.setStrokeColor(LINE)
            c.setLineWidth(3)
            c.line(x + 57, 330, x + 205, 330)
    c.showPage()

    # 5 - Voice and AI
    page_base(c, 5)
    title(c, "AI extracts the terms. People make the decision.", "Voice-first capture")
    image_contain(c, ROOT / "assets" / "ai-terms-review.png", 48, 80, 545, 325)
    bullet_list(c, [
        "Separate worker and hirer transcripts.",
        "Editable rate, duration, hours, location and payday.",
        "Missing facts become questions - never silent guesses.",
        "Browser read-aloud makes the final summary audible.",
    ], 645, 350, 265, 15, 14)
    label(c, "REAL CLOUD AI DEMO", 645, 116, PALE_GREEN, GREEN)
    c.showPage()

    # 6 - Confirmation
    page_base(c, 6)
    title(c, "Joining is not accepting. Confirmation stays explicit.", "Shared agreement")
    image_contain(c, ROOT / "assets" / "shared-confirmation.png", 370, 85, 542, 305)
    c.setFont("Helvetica-Bold", 22)
    c.setFillColor(INK)
    c.drawString(48, 345, "Worker")
    wrapped(c, "Creates the agreement and shares a private, single-use invitation.", 48, 310, 260, 15, MUTED, 21)
    c.setStrokeColor(LINE)
    c.line(48, 245, 305, 245)
    c.setFont("Helvetica-Bold", 22)
    c.setFillColor(INK)
    c.drawString(48, 205, "Hirer")
    wrapped(c, "Joins from a separate browser account, reviews the fixed terms and confirms independently.", 48, 170, 260, 15, MUTED, 21)
    c.showPage()

    # 7 - Ledger
    page_base(c, 7)
    title(c, "The ledger makes the balance visible.", "Work and payday")
    image_contain(c, ROOT / "assets" / "payday-ledger.png", 48, 78, 560, 330)
    c.setFont("Helvetica-Bold", 46)
    c.setFillColor(ORANGE)
    c.drawString(660, 320, "INR 200")
    c.setFont("Helvetica-Bold", 18)
    c.setFillColor(INK)
    c.drawString(662, 286, "remaining in the demo")
    bullet_list(c, [
        "Planned wages stay separate from earned wages.",
        "Application code calculates money in integer paise.",
        "Users can print or export the complete timeline.",
    ], 660, 232, 250, 14, 12)
    c.showPage()

    # 8 - Architecture and trust
    page_base(c, 8)
    title(c, "Trust comes from the workflow, not an AI claim.", "Architecture and safeguards")
    nodes = [
        (58, "Voice + text", "Accessible input"),
        (275, "Firebase AI", "Structured extraction"),
        (492, "Shared record", "Firestore + Auth"),
        (709, "Evidence trail", "Confirmations + ledger"),
    ]
    c.setStrokeColor(LINE)
    c.setLineWidth(4)
    c.line(160, 315, 800, 315)
    for x, head, sub in nodes:
        c.setFillColor(white)
        c.setStrokeColor(LINE)
        c.roundRect(x, 260, 180, 110, 12, fill=1, stroke=1)
        c.setFillColor(ORANGE)
        c.circle(x + 25, 340, 8, fill=1, stroke=0)
        c.setFont("Helvetica-Bold", 17)
        c.setFillColor(INK)
        c.drawString(x + 18, 305, head)
        c.setFont("Helvetica", 12)
        c.setFillColor(MUTED)
        c.drawString(x + 18, 280, sub)
    bullet_list(c, [
        "Saved terms are immutable; ledger events are append-only.",
        "Independent anonymous accounts and server timestamps preserve who confirmed what.",
        "No identity, legal enforceability or payment verification is overstated.",
    ], 100, 185, 760, 15, 10)
    c.showPage()

    # 9 - Launch
    page_base(c, 9)
    title(c, "Pilot narrowly. Expand only after field proof.", "Go-to-market")
    phases = [
        ("Pilot", "10-20 real job agreements", "Observe comprehension, correction and confirmation behavior."),
        ("Refine", "Hindi + English reliability", "Improve voice prompts, invitation handoff and recovery."),
        ("Repeat", "Contractors and worker groups", "Test recurring work, exports and payment reminders."),
        ("Expand", "Regional languages", "Add language support only after field validation."),
    ]
    for i, (head, metric, body) in enumerate(phases):
        y = 345 - i * 82
        c.setFillColor(ORANGE if i == 0 else INK)
        c.circle(74, y + 8, 9, fill=1, stroke=0)
        if i < len(phases) - 1:
            c.setStrokeColor(LINE)
            c.setLineWidth(3)
            c.line(74, y - 7, 74, y - 65)
        c.setFont("Helvetica-Bold", 20)
        c.setFillColor(INK)
        c.drawString(105, y, head)
        c.setFont("Helvetica-Bold", 14)
        c.setFillColor(ORANGE)
        c.drawString(250, y + 2, metric)
        wrapped(c, body, 480, y + 2, 400, 13, MUTED, 17)
    c.showPage()

    # 10 - Dependencies and risks
    page_base(c, 10)
    title(c, "Usable today, with clear production risks.", "Dependencies and cost")
    card(c, 48, 245, 270, 145, "Current stack", "React + TypeScript, Firebase Hosting, AI Logic, Anonymous Auth, Firestore and App Check.", GREEN)
    card(c, 345, 245, 270, 145, "Current cost model", "No user fee in the demo. Cloud AI and database usage must be quota-controlled before a public pilot.", ORANGE)
    card(c, 642, 245, 270, 145, "Key risks", "Browser speech quality, cloud availability, account recovery, data retention and unverified identity.", ORANGE_DARK)
    c.setFont("Helvetica-Bold", 21)
    c.setFillColor(INK)
    c.drawString(48, 170, "Mitigation next")
    wrapped(c, "Measure real usage, cap cloud spend, improve recovery and deletion controls, and keep every AI result reviewable before it becomes a record.", 48, 136, 820, 16, MUTED, 23)
    c.showPage()

    # 11 - Close
    page_base(c, 11)
    c.setFont("Helvetica-Bold", 40)
    c.setFillColor(INK)
    wrapped(c, "A spoken agreement should not disappear when the work begins.", 55, 405, 800, 40, INK, 52, True)
    c.setFont("Helvetica-Bold", 24)
    c.setFillColor(ORANGE)
    c.drawString(55, 274, "BolKarar keeps the word with the work.")
    label(c, "LIVE APP", 55, 189, PALE_GREEN, GREEN)
    c.setFont("Helvetica-Bold", 15)
    c.setFillColor(INK)
    c.drawString(55, 157, "https://bolkarar.web.app")
    label(c, "2:09 PRODUCT DEMO", 365, 189)
    c.setFont("Helvetica-Bold", 12)
    c.setFillColor(INK)
    youtube_url = "https://www.youtube.com/watch?v=lElBcPf5_HY"
    c.drawString(365, 157, youtube_url)
    c.linkURL(
        youtube_url,
        (365, 151, 365 + c.stringWidth(youtube_url, "Helvetica-Bold", 12), 174),
        relative=0,
        thickness=0,
    )
    label(c, "OPEN SOURCE", 800, 189)
    c.setFont("Helvetica-Bold", 15)
    c.setFillColor(INK)
    c.drawString(800, 157, "MIT licensed")
    c.showPage()

    c.save()
    print(OUTPUT)


if __name__ == "__main__":
    build()
