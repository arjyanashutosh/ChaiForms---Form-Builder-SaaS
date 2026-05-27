import { z } from "zod";

export interface ValidationRule {
  type: string; // "min" | "max" | "regex" | "email" | "range"
  value?: any;
  message?: string;
}

export interface FieldConfig {
  id: string;
  type: string;
  label: string;
  isRequired?: boolean;
  options?: any; // string[] for choices
  validationRules?: any; // ValidationRule[]
}

/**
 * Dynamically builds a Zod field schema based on database field configs
 */
export function buildFieldZodSchema(field: FieldConfig) {
  let schema: z.ZodTypeAny;

  const rules: ValidationRule[] = Array.isArray(field.validationRules)
    ? field.validationRules
    : [];

  const requiredMessage = `${field.label} is required`;

  switch (field.type) {
    case "email":
      let emailSchema = z.string().email(rules.find(r => r.type === "email")?.message || "Invalid email address");
      if (field.isRequired) {
        emailSchema = emailSchema.min(1, requiredMessage);
        schema = emailSchema;
      } else {
        schema = emailSchema.optional().or(z.literal("")).nullish();
      }
      break;

    case "number":
      let numberSchema = z.number({
        message: `${field.label} must be a number`,
      });

      // Apply range validations
      rules.forEach(rule => {
        if (rule.type === "min" && typeof rule.value === "number") {
          numberSchema = numberSchema.min(rule.value, rule.message || `${field.label} must be at least ${rule.value}`);
        }
        if (rule.type === "max" && typeof rule.value === "number") {
          numberSchema = numberSchema.max(rule.value, rule.message || `${field.label} must be at most ${rule.value}`);
        }
      });

      // Handle required/optional state via preprocess to parse strings to numbers safely
      schema = z.preprocess((val) => {
        if (val === "" || val === undefined || val === null) {
          return undefined;
        }
        const parsed = Number(val);
        return isNaN(parsed) ? val : parsed;
      }, field.isRequired ? numberSchema : numberSchema.optional().nullish());
      break;

    case "multi_select":
    case "checkbox":
      let arraySchema = z.array(z.string());
      if (field.isRequired) {
        arraySchema = arraySchema.min(1, rules.find(r => r.type === "min")?.message || "Please select at least one option");
        schema = arraySchema;
      } else {
        schema = arraySchema.optional().nullish();
      }
      break;

    case "rating":
      let ratingSchema = z.number().int().min(1, "Rating is required");
      const maxVal = typeof field.options?.max === "number" ? field.options.max : 5;
      ratingSchema = ratingSchema.max(maxVal, `Rating cannot exceed ${maxVal}`);
      
      schema = z.preprocess((val) => {
        if (val === "" || val === undefined || val === null) {
          return field.isRequired ? undefined : null;
        }
        return Number(val);
      }, field.isRequired ? ratingSchema : ratingSchema.optional().nullish());
      break;

    case "date":
      let dateSchema = z.string();
      if (field.isRequired) {
        dateSchema = dateSchema.min(1, requiredMessage);
        schema = dateSchema;
      } else {
        schema = dateSchema.optional().or(z.literal("")).nullish();
      }
      break;

    case "short_text":
    case "long_text":
    case "phone":
    case "url":
    default:
      let textSchema = z.string();

      rules.forEach(rule => {
        if (rule.type === "min" && typeof rule.value === "number") {
          textSchema = textSchema.min(rule.value, rule.message || `${field.label} is too short`);
        }
        if (rule.type === "max" && typeof rule.value === "number") {
          textSchema = textSchema.max(rule.value, rule.message || `${field.label} is too long`);
        }
        if (rule.type === "regex" && typeof rule.value === "string") {
          try {
            textSchema = textSchema.regex(new RegExp(rule.value), rule.message || `${field.label} format is invalid`);
          } catch (e) {
            console.error(`Invalid regex rule for field ${field.id}:`, rule.value);
          }
        }
      });

      if (field.isRequired) {
        textSchema = textSchema.min(1, requiredMessage);
        schema = textSchema;
      } else {
        schema = textSchema.optional().or(z.literal("")).nullish();
      }
      break;
  }

  return schema;
}

/**
 * Dynamically builds a Zod object schema for an entire list of form fields
 */
export function buildFormZodSchema(fields: FieldConfig[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  
  fields.forEach(field => {
    shape[field.id] = buildFieldZodSchema(field);
  });

  return z.object(shape);
}
