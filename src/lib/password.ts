// Match ASP.NET Core Identity's ASCII character classes. Length is checked by the form schema.
export function hasPasswordClasses(value: string) {
  return /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[^a-zA-Z0-9]/.test(value);
}
