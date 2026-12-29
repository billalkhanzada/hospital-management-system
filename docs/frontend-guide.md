# Frontend guide

Next.js, React, TypeScript, Tailwind CSS, TanStack Query, Axios, Formik, Yup, Zustand and Lucide icons.

## Where things go

| What | Where |
| --- | --- |
| A route | `src/app/(app)/<path>/page.tsx`. It only renders a screen |
| A screen or component for one area | `src/features/<name>/components` |
| API calls | `src/features/<name>/service.ts`, using `getJson`, `postJson` and others from `src/lib/api.ts` |
| Validation schema | `src/features/<name>/schema.ts`, built from `src/utils/validation.ts` |
| Types | `src/features/<name>/types.ts`. Shared ones in `src/types/api.ts` |
| Shared components | `src/components/ui`, `src/components/forms`, `src/components/layout` |
| Labels, menu and query keys | `src/constants` |
| Hooks used in several areas | `src/hooks` |
| Client state shared between screens | `src/stores` |

Use Zustand only for state such as the chosen location or an open menu. Data from the API belongs in TanStack Query.

## Load data

`QueryView` shows loading, refreshing, empty, error, connection and permission states.

```tsx
const query = useQuery({ queryKey: [KEYS.patients, params], queryFn: ({ signal }) => fetchPatients(params, signal) });
return (
  <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No patients here yet" />}>
    {(data) => <PatientTable rows={data.items} />}
  </QueryView>
);
```

## Save data

`useSave` runs the request, reloads the listed query keys and shows a message.

```tsx
const save = useSave({ save: saveRoom, refresh: [KEYS.rooms], success: "Room saved", showError: false });
```

Use `showError: false` inside a form, because the form already shows the error.

## Forms

`AppForm` validates on change and on blur, and places API errors beside their fields.

```tsx
<AppForm initialValues={{ name: "" }} schema={roomSchema} onSubmit={(values) => save.mutateAsync(values)}>
  {(form) => (
    <>
      <TextField name="name" label="Name" required />
      <FormActions><Button type="submit" isLoading={form.isSubmitting}>Save room</Button></FormActions>
    </>
  )}
</AppForm>
```

`required` on a field shows the mark and informs screen readers. The Yup schema enforces it. Repeat the rule in the API schema.

For long text that must not be lost, use `useUnsavedGuard(form.dirty)`.

## Dialogs

Render `Modal` and `ConfirmDialog` only while they are open. Both trap focus, close with Escape and return focus. Ask for confirmation before anything that is hard to undo. Never use `alert()` or `confirm()`.

## Styling

- Colors, corner sizes and motion are tokens in `src/app/globals.css`. Use names such as `bg-brand` and `text-ink-soft`, not hex values.
- A clinic can change its logo and brand color in settings.
- The marigold `now` color marks only the current moment and unread items.
- `DataTable` becomes a labelled list on phones. Give each column a clear `label`.
- Test at phone width. No page may scroll sideways.

## Writing in the interface

Use sentence case and plain verbs. A button says what happens: "Save patient", not "Submit". Errors say what is wrong and what to do.

## Words and languages

Text is written in English in the code. `useText()` gives `say("Save patient")`, which puts in the clinic's own words for patient, doctor, visit and location. Shared components do this for their labels themselves. In server components use `<Say>`. Only texts listed in `src/i18n/app-texts.ts` change, never something a person typed. Run `npm run texts` to renew that list; `npm run lint` reports when it is out of date.

Patient forms can have reviewed translations, see `src/i18n/form-language.ts`. Use `start` and `end` classes such as `ps-4`, not `left` and `right`, because some form languages run from right to left.

## Public pages

Pages without staff sign-in are in `src/features/public` and `src/features/portal`. Read private tokens from the part after `#`, never from the query.

## Code style

Strict TypeScript without `any`. Components stay small and do one job. Start a function whose purpose is not obvious with one short comment.
