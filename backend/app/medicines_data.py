"""Sample catalogue. Generic names only; prices and stock are invented for the demo."""

from app.models import Medicine

PAIN = "Pain and fever"
ALLERGY = "Allergy"
COLD = "Cough and cold"
STOMACH = "Stomach"
SKIN = "Skin care"
VITAMINS = "Vitamins"
ANTIBIOTICS = "Antibiotics"
HEART = "Blood pressure and heart"
DIABETES = "Diabetes"

# name, strength, form, category, pack, price in rupees, stock, most per order, prescription
ROWS = (
    ("Paracetamol", "500 mg", "Tablet", PAIN, "20 tablets", 60, 140, 5, False),
    ("Paracetamol", "120 mg / 5 ml", "Syrup", PAIN, "90 ml bottle", 110, 45, 3, False),
    ("Ibuprofen", "200 mg", "Tablet", PAIN, "20 tablets", 95, 80, 5, False),
    ("Ibuprofen", "400 mg", "Tablet", PAIN, "30 tablets", 180, 64, 3, False),
    ("Diclofenac", "1%", "Gel", PAIN, "50 g tube", 240, 28, 3, False),
    ("Cetirizine", "10 mg", "Tablet", ALLERGY, "10 tablets", 85, 90, 5, False),
    ("Loratadine", "10 mg", "Tablet", ALLERGY, "10 tablets", 120, 52, 5, False),
    ("Fexofenadine", "120 mg", "Tablet", ALLERGY, "10 tablets", 260, 0, 3, False),
    ("Fluticasone", "50 mcg", "Spray", ALLERGY, "120 sprays", 690, 14, 2, True),
    ("Dextromethorphan", "15 mg / 5 ml", "Syrup", COLD, "120 ml bottle", 175, 33, 2, False),
    ("Xylometazoline", "0.1%", "Spray", COLD, "10 ml bottle", 145, 41, 2, False),
    ("Oral rehydration salts", "20.5 g", "Sachet", STOMACH, "10 sachets", 250, 120, 5, False),
    ("Omeprazole", "20 mg", "Capsule", STOMACH, "14 capsules", 210, 58, 3, False),
    ("Domperidone", "10 mg", "Tablet", STOMACH, "50 tablets", 320, 22, 2, True),
    ("Clotrimazole", "1%", "Cream", SKIN, "20 g tube", 165, 37, 3, False),
    ("Hydrocortisone", "1%", "Cream", SKIN, "15 g tube", 130, 26, 2, False),
    ("Fusidic acid", "2%", "Cream", SKIN, "15 g tube", 285, 19, 2, True),
    ("Vitamin C", "500 mg", "Tablet", VITAMINS, "30 tablets", 340, 75, 3, False),
    ("Vitamin D3", "2,000 IU", "Capsule", VITAMINS, "30 capsules", 560, 48, 3, False),
    ("Folic acid", "5 mg", "Tablet", VITAMINS, "100 tablets", 190, 66, 2, False),
    ("Amoxicillin", "250 mg", "Capsule", ANTIBIOTICS, "20 capsules", 220, 40, 2, True),
    ("Amoxicillin", "500 mg", "Capsule", ANTIBIOTICS, "20 capsules", 390, 32, 2, True),
    ("Azithromycin", "250 mg", "Capsule", ANTIBIOTICS, "6 capsules", 410, 24, 2, True),
    ("Azithromycin", "500 mg", "Tablet", ANTIBIOTICS, "3 tablets", 430, 4, 2, True),
    ("Amlodipine", "5 mg", "Tablet", HEART, "30 tablets", 310, 70, 3, True),
    ("Amlodipine", "10 mg", "Tablet", HEART, "30 tablets", 480, 36, 3, True),
    ("Losartan", "50 mg", "Tablet", HEART, "20 tablets", 420, 44, 3, True),
    ("Atorvastatin", "20 mg", "Tablet", HEART, "10 tablets", 275, 39, 3, True),
    ("Metformin", "500 mg", "Tablet", DIABETES, "50 tablets", 230, 85, 3, True),
    ("Metformin", "850 mg", "Tablet", DIABETES, "30 tablets", 260, 31, 3, True),
)


def _slug(*parts: str) -> str:
    text = "-".join(parts).lower().replace("%", " percent")
    return "-".join("".join(c if c.isalnum() else " " for c in text).split())


def sample_medicines() -> list[Medicine]:
    return [
        Medicine(
            slug=_slug(name, strength, form),
            name=name,
            strength=strength,
            form=form,
            category=category,
            pack_label=pack,
            price_paisa=rupees * 100,
            stock=stock,
            max_per_order=most,
            needs_prescription=needs_prescription,
        )
        for name, strength, form, category, pack, rupees, stock, most, needs_prescription in ROWS
    ]
