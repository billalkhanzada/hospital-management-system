# Frontend guide

Next.js, React, TypeScript, Tailwind CSS, TanStack Query, Axios, Formik, Yup, Zustand, Motion and Phosphor icons.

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
const save = useSave({ save: saveService, refresh: [KEYS.services], success: "Service saved", showError: false });
```

Use `showError: false` inside a form, because the form already shows the error.

## Forms

`AppForm` validates on change and on blur, and places API errors beside their fields.

```tsx
<AppForm initialValues={{ name: "" }} schema={serviceSchema} onSubmit={(values) => save.mutateAsync(values)}>
  {(form) => (
    <>
      <TextField name="name" label="Name" required />
      <FormActions><Button type="submit" isLoading={form.isSubmitting}>Save service</Button></FormActions>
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
- A clinic can change the brand color in settings. A person can choose another one for their own screen.
- Every color token has a dark value in `html[data-theme="dark"]`. Check new screens in both themes.
- The design is flat and light. `shadow-panel` draws the thin line around a panel, and only things above the page, such as menus and dialogs, use `shadow-float`.
- Import icons from `src/components/ui/icons.tsx` only. Use an icon where it replaces words (close, next, remove) or helps to find a place (main menu, messages). A button that already says what it does gets no icon.
- Movement uses CSS first. Use `motion/react-m` when something changes place or leaves the page. `LazyMotion` runs in strict mode, so `motion.div` is not allowed.
- The marigold `now` color marks only the current moment and unread items.
- `DataTable` becomes a labelled list on phones. Give each column a clear `label`.
- Test at phone width. No page may scroll sideways.

## Appointment calendar

The files are in `src/features/appointments`. `calendar-view.tsx` loads the data and draws the bar, the small month and the statuses. `day-calendar.tsx` has one column per doctor, and phones get a list instead. `week-calendar.tsx` shows seven days as lists. `look.ts` has the color of each status, and `layout.ts` works out hours and overlaps.

A click on a free half hour opens the booking form with the doctor, day and time filled in.

## Display and sound

`/preferences` is open to every signed-in person. It sets the menu position, the bar position, the menu color, theme, main color, font, text size, movement, notification sound and volume. The code is in `src/features/preferences`.

- The choices are saved with `PUT /api/auth/preferences` and come back in `/api/auth/me`, so they follow the person to every device. The allowed values are in `options.ts` and in `auth.schemas.ts` of the backend. Change both together.
- `localStorage` holds a copy of the look, so a dark screen does not flash white while the page loads. It holds no personal data. Sign-in, patient and public pages keep the normal look.
- Sounds are made in the browser in `sounds.ts`. A browser plays them only after the person has clicked or typed once on the page.
- On phones the menu always opens from the menu button. The bar position works there too.

## Writing in the interface

Use sentence case and plain verbs. A button says what happens: "Save patient", not "Submit". Errors say what is wrong and what to do.

## Languages

Text is written in English in the code. `useText()` gives `say("Save patient")`, and shared components translate their labels themselves. In server components use `<Say>`. Add the Urdu text to `src/i18n/urdu.ts`; a missing entry shows English. Use `start` and `end` classes such as `ps-4`, not `left` and `right`, because Urdu runs from right to left.

## Public pages

Pages without staff sign-in are in `src/features/public` and `src/features/portal`. Read private tokens from the part after `#`, never from the query.

## Code style

Strict TypeScript without `any`. Components stay small and do one job. Start a function whose purpose is not obvious with one short comment.
