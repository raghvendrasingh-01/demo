export type TCommonProps = {
  title?: string;
  name?: string;
  icon?: string;
};

export type TProjectCategory = "AI / ML" | "Interactive 3D" | "Productivity";

export type TProjectArchitecture = {
  problem: string;
  systemDesign: string[];
  stackBreakdown: { layer: string; detail: string }[];
  repoLink?: string;
};

export type TProject = {
  id: string;
  description: string;
  category: TProjectCategory;
  tags: {
    name: string;
    color: string;
  }[];
  techStack: string[];
  previewId: "pulse" | "resume" | "typing" | "gradeflow" | "study" | "tax";
  accentColor: string;
  badge: string;
  image?: string;
  liveUrl: string;
  sourceCodeLink: string;
  architecture: TProjectArchitecture;
} & Required<Pick<TCommonProps, "name">>;

export type TTechCategory =
  | "Frontend"
  | "3D & Motion"
  | "Backend & Data"
  | "Tooling";

export type TTechnology = {
  category: TTechCategory;
  color: string;
  summary: string;
} & Required<Omit<TCommonProps, "title">>;

export type TNavLink = {
  id: string;
} & Required<Pick<TCommonProps, "title">>;

export type TLiveAppLink = {
  id: string;
  title: string;
  subtitle: string;
  route: string;
  liveUrl: string;
  badge: string;
  command: string;
  accent: string;
};

export type TService = {
  summary: string;
  stack: string[];
} & Required<Omit<TCommonProps, "name">>;

export type TMotion = {
  direction: "up" | "down" | "left" | "right" | "";
  type: "tween" | "spring" | "just" | "";
  delay: number;
  duration: number;
};
