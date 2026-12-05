import { defineSite } from "./define";

// apps/my-portfolio.
export const myPortfolio = defineSite({
  slug: "my-portfolio",
  name: "My Portfolio",
  collections: ["posts", "categories"],
});
