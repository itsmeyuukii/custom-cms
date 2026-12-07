import type { ResolvedImage } from "@custom-cms/blocks";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Profile } from "./Profile";

const photo: ResolvedImage = {
  id: "img-1",
  url: "/me.png",
  alt: "Portrait",
  filename: "me.png",
  mimeType: "image/png",
  size: 1,
};

describe("Profile", () => {
  it("renders the name, role, facts, photo and buttons", () => {
    render(
      <Profile
        name="Ada Example"
        role="Software engineer"
        summary="Builds things."
        photo={photo}
        meta={[
          { key: "location", value: "Manila" },
          { key: "status", value: "open to work" },
        ]}
        primaryLabel="See work"
        primaryHref="#work"
        secondaryLabel="Email"
        secondaryHref="mailto:ada@example.dev"
      />,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Ada Example",
    );
    expect(screen.getByText("Software engineer")).toBeInTheDocument();
    expect(screen.getByText("location")).toBeInTheDocument();
    expect(screen.getByText("Manila")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Portrait" })).toHaveAttribute(
      "src",
      "/me.png",
    );
    expect(screen.getByRole("link", { name: "See work" })).toHaveAttribute(
      "href",
      "#work",
    );
    expect(screen.getByRole("link", { name: "Email" })).toHaveAttribute(
      "href",
      "mailto:ada@example.dev",
    );
  });

  it("leaves out unsafe links and images from another host", () => {
    render(
      <Profile
        name="Ada"
        photo={{ ...photo, url: "https://evil.example/x.png" }}
        primaryLabel="Bad"
        primaryHref="javascript:alert(1)"
      />,
    );
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByRole("term")).toBeNull();
  });
});
