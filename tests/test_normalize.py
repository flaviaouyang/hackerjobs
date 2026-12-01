import dataclasses

import pytest
from conftest import make_posting

from hackerjobs.models import EMPTY_POSTINGS, Kind, Money, Pay, Role
from hackerjobs.normalize import normalize

TEXT = (
    "Acme | Engineer | Boston | $100k-150k | jobs@acme.example\n"
    "Acme builds rockets for small satellites. Benefits: unlimited PTO, 401K match.\n"
    "We raised $12.5M in our Series A at a $1.2B valuation."
)


def test_hiring_fields_are_cleaned() -> None:
    posting = dataclasses.replace(
        make_posting(),
        locations=("Boston, Massachusetts, USA", "Remote (US)", "Remote"),
        roles=(
            Role("Engineer", Pay(100, 150, "$", "year"), ("Remote (US)",), None),
            Role(".*", None, (), None),
        ),
        technologies=("postgres", "LLMs", "C/C++", "Python"),
        pay=Pay(150000, 100000, "$", "year"),
        applications_closed=False,
    )
    cleaned = normalize(TEXT, posting)
    assert cleaned.locations == ("Boston, MA", "US")
    assert cleaned.roles == (Role("Engineer", Pay(100, 150, "USD", "year"), ("US",), None),)
    assert cleaned.role_categories == ("Engineering",)
    assert cleaned.technologies == ("PostgreSQL", "C", "C++", "Python")
    assert cleaned.pay == Pay(100000, 150000, "USD", "year")
    assert cleaned.applications_closed is None


def test_only_copied_text_is_kept() -> None:
    posting = dataclasses.replace(
        make_posting("Globex"),
        company_description="Acme builds rockets for small satellites.",
        company_stage="seed",
        funding=Money(12_500_000, "$"),
        valuation=Money(3_000_000_000, "USD"),
        benefits=("unlimited PTO.", "free lunch", "401K match", "- Unlimited PTO"),
        contact="hr@acme.example",
        pay=Pay(90000, None, "USD", "year"),
    )
    cleaned = normalize(TEXT, posting)
    assert cleaned.company is None
    assert cleaned.company_description == "Acme builds rockets for small satellites."
    assert cleaned.company_stage is None
    assert cleaned.funding == Money(12_500_000, "USD")
    assert cleaned.valuation is None
    assert cleaned.benefits == ("Unlimited PTO", "401K match")
    assert (
        normalize(TEXT, dataclasses.replace(posting, company_stage="series-a")).company_stage
        == "series-a"
    )
    assert cleaned.contact is None
    assert cleaned.pay is None


def test_unread_role_titles_take_the_model_reading_or_other() -> None:
    seeking = dataclasses.replace(
        EMPTY_POSTINGS[Kind.SEEKING], roles=("Generalist",), role_categories=("Product",)
    )
    assert normalize("", seeking).role_categories == ("Product",)
    hiring = dataclasses.replace(make_posting(), roles=(Role("Chef", None, (), None),))
    assert normalize("", hiring).role_categories == ("Other",)


def test_candidate_arrangements_fall_back_to_the_single_reading() -> None:
    posting = dataclasses.replace(EMPTY_POSTINGS[Kind.SEEKING], remote="hybrid")
    assert normalize("", posting).arrangements == ("hybrid",)
    stated = dataclasses.replace(posting, arrangements=("remote", "onsite"))
    assert normalize("", stated).arrangements == ("remote", "onsite")


def test_consulting_needs_evidence_in_the_post() -> None:
    posting = dataclasses.replace(make_posting(), industries=("Consulting & agencies", "AI/ML"))
    product = "We build AI to replace traditional ad agencies."
    assert normalize(product, posting).industries == ("AI/ML",)
    consultancy = "We are a small software consultancy working with startups."
    assert normalize(consultancy, posting).industries == ("Consulting & agencies", "AI/ML")


def test_text_with_an_address_not_written_in_the_post_is_dropped() -> None:
    text = "Email pascual (at) arthos (dot) inc. Or send your resume to jerry@numeralhq.com"
    decoded = dataclasses.replace(
        make_posting(), application_instructions="Email pascual@arthos.inc"
    )
    assert normalize(text, decoded).application_instructions is None
    mistyped = dataclasses.replace(
        make_posting(), application_instructions="Send your resume to jerry@numeral.com"
    )
    assert normalize(text, mistyped).application_instructions is None
    exact = dataclasses.replace(
        make_posting(), application_instructions="send your resume to jerry@numeralhq.com"
    )
    assert (
        normalize(text, exact).application_instructions == "send your resume to jerry@numeralhq.com"
    )


def test_candidate_fields() -> None:
    text = (
        "Location: Lille\nEmail: jo@example.com\nGitHub: https://github.com/jo\n"
        "5 years of experience"
    )
    posting = dataclasses.replace(
        EMPTY_POSTINGS[Kind.SEEKING],
        roles=("Backend Engineer", "I want something interesting and well paid at a large company"),
        contact="jo@example.com",
        github="https://github.com/jo",
        linkedin="https://linkedin.com/in/made-up",
        experience_years=500,
    )
    cleaned = normalize(text, posting)
    assert cleaned.roles == ("Backend Engineer",)
    assert cleaned.contact == "jo@example.com"
    assert cleaned.github == "https://github.com/jo"
    assert cleaned.linkedin is None
    assert cleaned.experience_years is None


def test_links_must_be_urls_in_the_post() -> None:
    text = (
        "Email: taylor@taylorgood.com | GitHub: MaxHass12 | LinkedIn: linkedin.com/in/jo\n"
        "Résumé: available upon request. I'm Jo Smith."
    )
    posting = dataclasses.replace(
        EMPTY_POSTINGS[Kind.SEEKING],
        github="MaxHass12",
        linkedin="linkedin.com/in/jo",
        resume_url="available upon request",
    )
    cleaned = normalize(text, posting)
    assert cleaned.github is None
    assert cleaned.linkedin == "linkedin.com/in/jo"
    assert cleaned.resume_url is None


def test_candidate_interests_are_tidied_phrases() -> None:
    posting = dataclasses.replace(
        EMPTY_POSTINGS[Kind.SEEKING],
        interests=("game development", "Developer tools.", "game Development"),
    )
    assert normalize("I want to work in the games industry", posting).interests == (
        "Game development",
        "Developer tools",
    )


def test_company_found_only_in_an_email_is_no_name() -> None:
    text = "Location: REMOTE | 50% rev share\n\nemail: bkalyan at proton dot me"
    assert normalize(text, make_posting("bkalyan")).company is None
    assert (
        normalize(
            "Otherling | Engineer\n\notherling@otherling.com", make_posting("Otherling")
        ).company
        == "Otherling"
    )


@pytest.mark.parametrize(
    ("company", "email"),
    [("Makeshift Software", "herbert@makeshift.software"), ("Acme", "jobs at acme dot io")],
)
def test_company_named_by_its_email_domain_is_kept(company: str, email: str) -> None:
    text = f"Hey HN! We're building ThunderTruck.\n\nemail: {email}"
    assert normalize(text, make_posting(company)).company == company


def test_free_mail_domain_is_no_company_name() -> None:
    assert normalize("Hey HN!\n\nemail: jo@gmail.com", make_posting("Gmail")).company is None


def test_generic_company_names_are_no_name() -> None:
    posting = dataclasses.replace(make_posting("Confidential"))
    assert normalize("Confidential | Senior Engineer | Khobar", posting).company is None
