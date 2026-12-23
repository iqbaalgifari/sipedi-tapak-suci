import * as yup from "yup";

/**
 * Frontend validation, mirroring the backend (LoginSchema & RegisterSchema).
 *
 * IMPORTANT: the rules below are a sensible default. Make them identical to the
 * rules in the backend's `validation/InputValidation.js` (min/max length,
 * regex, etc.) so the frontend and backend never disagree.
 *
 * Messages use i18n: t(key, defaultValue). If the key doesn't exist yet in your
 * locale files, the English default is shown.
 */

type Translate = (key: string, defaultValue: string) => string;

export const createLoginSchema = (t: Translate) =>
  yup.object({
    email: yup
      .string()
      .trim()
      .required(t("validation.email_required", "Email is required"))
      .email(t("validation.email_invalid", "Email format is invalid")),
    password: yup
      .string()
      .required(t("validation.password_required", "Password is required")),
  });

export const createRegisterSchema = (t: Translate) =>
  yup.object({
    username: yup
      .string()
      .trim()
      .required(t("validation.username_required", "Username is required"))
      .min(3, t("validation.username_min", "Username must be at least 3 characters"))
      .max(20, t("validation.username_max", "Username must be at most 20 characters"))
      .matches(
        /^[a-zA-Z0-9_]+$/,
        t(
          "validation.username_format",
          "Username can only contain letters, numbers, and underscores"
        )
      ),
    email: yup
      .string()
      .trim()
      .required(t("validation.email_required", "Email is required"))
      .email(t("validation.email_invalid", "Email format is invalid")),
    password: yup
      .string()
      .required(t("validation.password_required", "Password is required"))
      .min(8, t("validation.password_min", "Password must be at least 8 characters"))
      .matches(
        /[a-z]/,
        t("validation.password_lowercase", "Password must contain a lowercase letter")
      )
      .matches(
        /[A-Z]/,
        t("validation.password_uppercase", "Password must contain an uppercase letter")
      )
      .matches(
        /[0-9]/,
        t("validation.password_number", "Password must contain a number")
      ),
  });

export type FieldErrors = Record<string, string>;

/**
 * Same behavior as the backend middleware: validate with abortEarly: false,
 * then keep only the FIRST error message per field.
 */
export async function validateForm(
  schema: yup.AnyObjectSchema,
  values: Record<string, unknown>
): Promise<{ isValid: boolean; errors: FieldErrors }> {
  try {
    await schema.validate(values, { abortEarly: false });
    return { isValid: true, errors: {} };
  } catch (error) {
    if (!(error instanceof yup.ValidationError)) throw error;

    const errors: FieldErrors = {};
    for (const err of error.inner) {
      if (err.path && !errors[err.path]) {
        errors[err.path] = err.message;
      }
    }
    return { isValid: false, errors };
  }
}