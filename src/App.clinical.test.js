import React from "react";
import "@testing-library/jest-dom";
import { render, screen, fireEvent } from "@testing-library/react";
import { I18nProvider, useI18n } from "./contexts/I18nContext";
import { BloodGroupCard, EmptyState, StatusBadge } from "./components/clinical/ClinicalPrimitives";
import { roleToDashboardPath } from "./utils/authUtils";

function I18nHarness() {
  const { lang, setLanguage, t } = useI18n();
  return (
    <div>
      <span data-testid="active-lang">{lang}</span>
      <span data-testid="translated-nav">{t("nav.messages", "Messages")}</span>
      <button type="button" onClick={() => setLanguage("hi")}>
        Switch Hindi
      </button>
      <button type="button" onClick={() => setLanguage("gu")}>
        Switch Gujarati
      </button>
    </div>
  );
}

describe("HemoCare 2.0 Frontend Core & Clinical Design Primitives", () => {
  test("maps all 11 enterprise roles cleanly to dedicated dashboard routes", () => {
    expect(roleToDashboardPath("super_admin")).toBe("/admin-dashboard");
    expect(roleToDashboardPath("hospital_admin")).toBe("/hospital-dashboard");
    expect(roleToDashboardPath("doctor")).toBe("/hospital-dashboard");
    expect(roleToDashboardPath("nurse")).toBe("/hospital-dashboard");
    expect(roleToDashboardPath("receptionist")).toBe("/hospital-dashboard");
    expect(roleToDashboardPath("blood_bank_admin")).toBe("/bloodbank-dashboard");
    expect(roleToDashboardPath("blood_bank_staff")).toBe("/bloodbank-dashboard");
    expect(roleToDashboardPath("lab_technician")).toBe("/lab-management");
    expect(roleToDashboardPath("patient")).toBe("/patient-dashboard");
    expect(roleToDashboardPath("donor")).toBe("/donor-dashboard");
    expect(roleToDashboardPath("blood_donor")).toBe("/donor-dashboard");
  });

  test("supports English, Hindi, and Gujarati translations via I18nProvider", () => {
    render(
      <I18nProvider>
        <I18nHarness />
      </I18nProvider>
    );

    expect(screen.getByTestId("active-lang")).toHaveTextContent("en");
    fireEvent.click(screen.getByText("Switch Hindi"));
    expect(screen.getByTestId("active-lang")).toHaveTextContent("hi");
    fireEvent.click(screen.getByText("Switch Gujarati"));
    expect(screen.getByTestId("active-lang")).toHaveTextContent("gu");
  });

  test("renders clinical StatusBadge, BloodGroupCard, and EmptyState with accessible semantics", () => {
    render(
      <div>
        <StatusBadge status="Verified" />
        <BloodGroupCard group="O-" units={3} reservedUnits={1} />
        <EmptyState title="No lab panels" description="Queue a viral screening panel." />
      </div>
    );

    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("Critical")).toBeInTheDocument();
    expect(screen.getByText("O-")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: /O- stock level: 3 units/i })).toBeInTheDocument();
    expect(screen.getByText("No lab panels")).toBeInTheDocument();
  });
});
