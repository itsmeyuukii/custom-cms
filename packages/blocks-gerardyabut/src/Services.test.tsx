import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Services } from "./Services";

describe("Portfolio Services", () => {
  it("numbers each service in order", () => {
    render(
      <Services
        heading="What I can do."
        services={[
          { title: "Full-Stack", description: "End to end." },
          { title: "System Design" },
        ]}
      />,
    );
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Full-Stack", "System Design"]);
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("02")).toBeInTheDocument();
    expect(screen.getByText("End to end.")).toBeInTheDocument();
  });
});
