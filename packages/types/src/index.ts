export type UserRole = "USER" | "ADMIN";

export type FormVisibility = "PUBLIC" | "UNLISTED" | "PRIVATE";

export type FieldType =
  | "short_text"
  | "long_text"
  | "email"
  | "number"
  | "single_select"
  | "multi_select"
  | "checkbox"
  | "dropdown"
  | "date"
  | "rating"
  | "phone"
  | "url"
  | "file_upload"
  | "linear_scale";
