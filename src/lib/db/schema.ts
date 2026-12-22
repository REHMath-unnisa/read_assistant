export type ThemeName = "cream" | "blue" | "green" | "dark";
export type FontName = "atkinson" | "verdana" | "arial";

export interface ReadingSettings {
  id: "reading";
  font: FontName;
  fontSize: number;
  letterSpacing: number;
  wordSpacing: number;
  lineHeight: number;
  theme: ThemeName;
}

export interface DocumentRecord {
  id: string;
  title: string;
  text: string;
  createdAt: number;
}

export const defaultSettings: ReadingSettings = {
  id: "reading",
  font: "atkinson",
  fontSize: 20,
  letterSpacing: 0.05,
  wordSpacing: 0.175,
  lineHeight: 1.5,
  theme: "cream",
};
