"use client";

// Checkout's forms: contact and address, a shipping option per group, how the shopper
// pays, and "Place order" (a manual method) or the payment itself (an online one,
// paid before the order exists). Each saves through its server action, which answers
// with the page re-rendered from the cart (`refresh()`).

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Grid } from "@astryxdesign/core/Grid";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { type ElementEvent, HyphaElement } from "@hyphacommerce/storefront-elements/react";
import { createContext, useContext, useEffect, useMemo, useState, useTransition } from "react";

import {
  type CartPaymentResult,
  type Details,
  placeOrder,
  saveDetails,
  selectPaymentMethod,
  selectShipping,
  startCartPayment,
} from "@/app/[country]/actions";
import { AddressFields } from "@/components/address-fields";
import { CartMessages } from "@/components/cart-messages";
import { Skeleton } from "@/components/skeletons";
import {
  ADDRESS_FIELDS,
  type AddressFormat,
  type AddressValues,
  type FieldProblems,
  fieldLabel,
  missingIn,
} from "@/lib/address";
import { type CartMessage, type PlacedMessages, statusOf } from "@/lib/cart-messages";
import { saleLabel } from "@/lib/prices";
import { useT } from "@/lib/use-t";
import type { StorefrontSchemas } from "@hyphacommerce/sdk/storefront";
import { useLocale } from "@/components/locale";

/** Checkout's messages and the address form's, beside the shared ones: the checkout's
 * layout sends them. */
const useCheckoutT = () => useT<"checkout" | "address">();

/** Contact and shipping address, saved together; the address laid out as its country
 * does (`format`). */
export function DetailsForm({
  countryName,
  format,
  initial,
  initialOptIn,
  emailFixed = false,
  saved,
  messages,
  suggestion,
}: {
  countryName: string;
  format: AddressFormat;
  initial: Details;
  /** Whether the shopper ticked "Email me with news and offers". */
  initialOptIn: boolean;
  /** A signed-in shopper's cart keeps their account's email. */
  emailFixed?: boolean;
  /** Whether the cart already has them (the button says "Update"). */
  saved: boolean;
  /** The cart's messages about the email and the address. */
  messages?: Pick<PlacedMessages, "email" | "address" | "fields">;
  /** A corrected address the store's verification app is confident of. */
  suggestion?: Suggestion;
}) {
  const locale = useLocale();
  const t = useCheckoutT();
  const [details, setDetails] = useState(initial);
  const [optIn, setOptIn] = useState(initialOptIn);
  const [error, setError] = useState<string>();
  const [problems, setProblems] = useState<FieldProblems>();
  const [pending, start] = useTransition();
  const [tried, setTried] = useState(false);
  // Fields changed since the last save: the cart's messages about them are for what was
  // saved, so they wait for the next one.
  const [edited, setEdited] = useState<ReadonlySet<string>>(new Set());
  // "Use as entered": a warning never blocks, so nothing needs recording.
  const [kept, setKept] = useState(false);
  const suggesting = suggestion !== undefined && !kept && edited.size === 0;

  const set = (key: keyof Details) => (value: string) => {
    setDetails((d) => ({ ...d, [key]: value }));
    setEdited((e) => (e.has(key) ? e : new Set(e).add(key)));
    // A field changed since the save no longer has the problem it reported.
    if (key !== "email") setProblems((p) => (p?.[key] ? { ...p, [key]: undefined } : p));
  };
  // A picked autocomplete suggestion: its fields replace what's typed, and what saving
  // them would refuse shows under each.
  const fill = (values: Partial<AddressValues>, found: FieldProblems) => {
    setDetails((d) => ({ ...d, ...values }));
    setEdited((e) => new Set([...e, ...Object.keys(values)]));
    setProblems(found);
  };
  const required = (key: keyof Details) =>
    tried && details[key].trim() === ""
      ? { type: "error" as const, message: t("common.required") }
      : undefined;
  const fieldMessages: PlacedMessages["fields"] = {};
  for (const field of ADDRESS_FIELDS) {
    if (!edited.has(field)) fieldMessages[field] = messages?.fields[field];
  }

  const save = (next: Details) =>
    start(async () => {
      // A save answers with the page re-rendered (`refresh` in the action).
      const result = await saveDetails(locale, next, optIn);
      setError(result?.error);
      setProblems(result?.problems);
      if (!result) setEdited(new Set());
    });
  const submit = () => {
    setTried(true);
    if (details.email.trim() === "" || missingIn(format, details).length > 0) return;
    save(details);
  };
  // The suggestion in place of where the address is, keeping who it's for.
  const acceptSuggestion = () => {
    if (!suggestion) return;
    const next: Details = {
      ...details,
      company: suggestion.company ?? details.company,
      line1: suggestion.line1,
      line2: suggestion.line2 ?? "",
      city: suggestion.city,
      province: suggestion.province ?? "",
      postal_code: suggestion.postal_code ?? "",
    };
    setDetails(next);
    save(next);
  };

  const field = (
    key: keyof Details,
    label: string,
    options: { required?: boolean; type?: "email"; disabled?: boolean } = {},
  ) => (
    <TextInput
      size="lg"
      label={label}
      type={options.type}
      isRequired={options.required}
      isOptional={!options.required}
      isDisabled={options.disabled}
      value={details[key]}
      onChange={set(key)}
      status={
        (options.required ? required(key) : undefined) ??
        (key === "email" && !edited.has("email") ? statusOf(t, messages?.email) : undefined)
      }
    />
  );

  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <Text type="large" weight="bold">
          {t("checkout.contact")}
        </Text>
        {field("email", t("checkout.email"), {
          required: true,
          type: "email",
          disabled: emailFixed,
        })}
        {emailFixed && (
          <Text type="supporting" color="secondary">
            {t("checkout.email_fixed")}
          </Text>
        )}
        <CheckboxInput label={t("checkout.marketing_opt_in")} value={optIn} onChange={setOptIn} />
      </VStack>
      <VStack gap={3}>
        <VStack gap={1}>
          <Text type="large" weight="bold">
            {t("checkout.shipping_address")}
          </Text>
          <Text type="supporting">{t("checkout.ships_to", { country: countryName })}</Text>
        </VStack>
        {suggesting ? (
          <AddressSuggestion
            suggestion={suggestion}
            pending={pending}
            onAccept={acceptSuggestion}
            onKeep={() => setKept(true)}
          />
        ) : (
          <CartMessages
            t={t}
            labelOf={(f) => fieldLabel(t, format, f)}
            messages={
              edited.size === 0
                ? messages?.address.filter((m) => m.code !== "address_corrections_suggested")
                : undefined
            }
          />
        )}
        <AddressFields
          format={format}
          values={details}
          onChange={(key, value) => set(key)(value)}
          problems={problems}
          messages={fieldMessages}
          tried={tried}
          size="lg"
          onFill={fill}
        />
      </VStack>
      {error && <Banner status="error" title={error} />}
      <div>
        <Button
          label={saved ? t("checkout.update_details") : t("checkout.continue_to_shipping")}
          variant={saved ? "secondary" : "primary"}
          size="lg"
          isLoading={pending}
          clickAction={submit}
        />
      </div>
    </VStack>
  );
}

/** An address the store's verification app suggests. */
type Suggestion = StorefrontSchemas["SuggestedAddressResponse"];

/** "Did you mean …?": the suggested address, to use or to keep the address as entered. */
function AddressSuggestion({
  suggestion,
  pending,
  onAccept,
  onKeep,
}: {
  suggestion: Suggestion;
  pending: boolean;
  onAccept: () => void;
  onKeep: () => void;
}) {
  const t = useCheckoutT();
  const lines = [
    suggestion.company,
    suggestion.line1,
    suggestion.line2,
    [suggestion.postal_code, suggestion.city].filter(Boolean).join(" "),
    suggestion.province_name ?? suggestion.province,
  ].filter(Boolean);
  return (
    <div className="shop-address-suggestion">
      <VStack gap={3}>
        <VStack gap={1}>
          <Text weight="bold">{t("checkout.suggestion_title")}</Text>
          {lines.map((line) => (
            <Text key={line}>{line}</Text>
          ))}
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button
            label={t("checkout.use_suggestion")}
            variant="primary"
            isLoading={pending}
            clickAction={onAccept}
          />
          <Button label={t("checkout.use_as_entered")} variant="ghost" clickAction={onKeep} />
        </HStack>
      </VStack>
    </div>
  );
}

/** A shipping offer as shown: `price` ("€5.00", or "Free" when a discount takes all of
 * it), with the price before a discount struck through beside it (`was`). */
export type Offer = { option: string; label: string; price: string; was?: string | null };

/** One group's shipping options; choosing one saves it. */
export function ShippingChoice({
  group,
  heading,
  offers,
  selected,
  problem,
  messages,
}: {
  group: string;
  heading?: string;
  offers: Offer[];
  selected?: string;
  problem?: boolean;
  /** The cart's messages about this group and its chosen option. */
  messages?: CartMessage[];
}) {
  const locale = useLocale();
  const t = useCheckoutT();
  const [value, setValue] = useState(selected ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const choose = (option: string) => {
    setValue(option);
    start(async () => {
      const result = await selectShipping({ locale, group, option });
      setError(result?.error);
      if (result) setValue(selected ?? "");
    });
  };

  if (offers.length === 0) {
    return <Banner status="warning" title={t("checkout.no_shipping")} />;
  }
  return (
    <VStack gap={2}>
      {problem && <Banner status="warning" title={t("checkout.option_unavailable")} />}
      <RadioList
        label={heading ?? t("checkout.shipping_method")}
        isLabelHidden={!heading}
        containerClassName="shop-choice-cards"
        value={value}
        onChange={choose}
        isDisabled={pending}
      >
        {offers.map((o) => (
          <RadioListItem
            key={o.option}
            value={o.option}
            label={o.label}
            endContent={
              o.was ? (
                <span>
                  <VisuallyHidden>{saleLabel(t, o.was, o.price)}</VisuallyHidden>
                  <HStack as="span" gap={2} vAlign="center" aria-hidden="true">
                    <Text type="body" color="secondary" hasStrikethrough hasTabularNumbers>
                      {o.was}
                    </Text>
                    <Text type="body" weight="medium" hasTabularNumbers>
                      {o.price}
                    </Text>
                  </HStack>
                </span>
              ) : (
                <Text type="body" weight="medium" hasTabularNumbers>
                  {o.price}
                </Text>
              )
            }
          />
        ))}
      </RadioList>
      <CartMessages t={t} messages={messages} />
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}

export type Method = { id: string; name: string; instructions: string | null };

/** The payment step's id, for "Place order" to go back to. */
export const PAYMENT_STEP = "payment";

/** How the shopper pays: one of the cart's methods, each a wide card; choosing one
 * saves it. The chosen method's card holds its instructions (bank details) or, paid
 * online, its payment form (`detail`), as Shopify's checkout does. */
export function PaymentChoice({
  methods,
  selected,
  problem,
  detail,
}: {
  methods: Method[];
  selected?: string;
  /** The cart's method isn't offered any more (disabled, or not in this market). */
  problem?: boolean;
  /** What the saved method's card holds below its name (the online payment form). */
  detail?: React.ReactNode;
}) {
  const locale = useLocale();
  const t = useCheckoutT();
  const [value, setValue] = useState(selected ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const choose = (method: string) => {
    setValue(method);
    start(async () => {
      const result = await selectPaymentMethod({ locale, method });
      setError(result?.error);
      if (result) setValue(selected ?? "");
    });
  };

  return (
    <VStack gap={2}>
      {problem && <Banner status="warning" title={t("checkout.method_unavailable")} />}
      <RadioList
        label={t("checkout.payment_method")}
        isLabelHidden
        containerClassName="shop-choice-cards"
        value={value}
        onChange={choose}
        isDisabled={pending}
      >
        {methods.map((m) => {
          const chosen = m.id === value;
          // The form only once the cart has the method (the server sends it then).
          const form = chosen && m.id === selected ? detail : undefined;
          return (
            <RadioListItem
              key={m.id}
              value={m.id}
              label={<Text weight="medium">{m.name}</Text>}
              className="shop-option-top"
              description={
                chosen && (m.instructions || form) ? (
                  <>
                    {m.instructions && <span className="shop-pre-line">{m.instructions}</span>}
                    {form && <ChoiceDetail>{form}</ChoiceDetail>}
                  </>
                ) : undefined
              }
            />
          );
        })}
      </RadioList>
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}

/**
 * A form inside a chosen option's card. The card hands clicks on its surface to its
 * radio (which would take focus from the form's fields), so clicks here stop.
 */
function ChoiceDetail({ children }: { children: React.ReactNode }) {
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- not a control: it only keeps the card's click delegation out of the form
    <div className="shop-choice-detail" onClick={(event) => event.stopPropagation()}>
      {children}
    </div>
  );
}

/** "Place order", at the total the shopper sees. */
export function PlaceOrder({
  total,
  attempt,
  ready,
  missing,
}: {
  total: { amount: number; currency: string };
  /** One per render of the checkout: a double click places one order. */
  attempt: string;
  ready: boolean;
  /** What's left to do before the order can be placed. */
  missing?: string;
}) {
  const locale = useLocale();
  const t = useCheckoutT();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <VStack gap={2}>
      <Button
        label={t("checkout.place_order")}
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={!ready}
        isLoading={pending}
        clickAction={() =>
          start(async () => {
            const result = await placeOrder({ locale, total, attempt });
            if (result) setError(result.error);
            if (result?.step === "payment") {
              document.getElementById(PAYMENT_STEP)?.scrollIntoView({ behavior: "smooth" });
            }
          })
        }
      />
      {!ready && missing && <Text type="supporting">{missing}</Text>}
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}

/** How long the checkout waits for the provider to confirm a payment the shopper made. */
const CONFIRM_TRIES = 15;
const CONFIRM_DELAY_MS = 2000;

/**
 * What the checkout's payment form (in the payment step) and its "Pay" button (in the
 * summary) share: Shopify's way, the provider's form appears once the method is chosen
 * and the summary's one button pays with it.
 */
type OnlinePayment = {
  /** The mounted payment element, for `submit()`. */
  element: HTMLElement | null;
  setElement: (element: HTMLElement | null) => void;
  /** The form can be submitted. */
  ready: boolean;
  setReady: (ready: boolean) => void;
  /** A provider's page to send the shopper to instead (a redirect method). */
  redirect: string | null;
  setRedirect: (url: string | null) => void;
  /** The cart's money is committed already (a reload after paying): just place the order. */
  committed: boolean;
  setCommitted: (committed: boolean) => void;
  /** Paying (or placing the order after): the button waits. */
  paying: boolean;
  setPaying: (paying: boolean) => void;
  /** What the shopper should see, under the form and the button. */
  error: string | null;
  setError: (error: string | null) => void;
  /** Places the order once the money is committed (asked again while it's confirmed). */
  place: () => Promise<void>;
};

const PaymentContext = createContext<OnlinePayment | null>(null);

function usePayment(): OnlinePayment {
  const payment = useContext(PaymentContext);
  if (!payment) throw new Error("the payment form and button need <CheckoutPayment>");
  return payment;
}

/** The checkout's payment state, for the form and the button it holds. */
export function CheckoutPayment({
  total,
  attempt,
  children,
}: {
  total: { amount: number; currency: string };
  attempt: string;
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const t = useCheckoutT();
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const [redirect, setRedirect] = useState<string | null>(null);
  const [committed, setCommitted] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { amount, currency } = total;
  const value = useMemo<OnlinePayment>(() => {
    const place = async () => {
      setPaying(true);
      setError(null);
      for (let tries = 0; tries < CONFIRM_TRIES; tries++) {
        // Success leaves this page (the action redirects to the confirmation).
        const result = await placeOrder({ locale, total: { amount, currency }, attempt });
        if (!result?.pending) {
          setPaying(false);
          if (result) setError(result.error);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, CONFIRM_DELAY_MS));
      }
      setPaying(false);
      setError(t("checkout.payment_confirming"));
    };
    return {
      element,
      setElement: (next) => {
        setElement(next);
        if (!next) setReady(false);
      },
      ready,
      setReady,
      redirect,
      setRedirect,
      committed,
      setCommitted,
      paying,
      setPaying,
      error,
      setError,
      place,
    };
  }, [element, ready, redirect, committed, paying, error, locale, amount, currency, attempt, t]);
  return <PaymentContext.Provider value={value}>{children}</PaymentContext.Provider>;
}

/**
 * The online method's payment form, under the method once it's chosen and the cart is
 * ready: it starts the cart's payment and mounts the provider's element (its own
 * button hidden: the summary's "Pay" pays). Restarted (by its `key`) when the method
 * or the total changes.
 */
export function OnlinePaymentForm({ total }: { total: { amount: number; currency: string } }) {
  const locale = useLocale();
  const t = useCheckoutT();
  const payment = usePayment();
  const [started, setStarted] = useState<CartPaymentResult | null>(null);
  const [round, setRound] = useState(0);
  // The provider's form said it's ready (`hypha:ready`): until then, its skeleton.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let current = true;
    const run = async () => {
      const returnUrl = new URL(
        `${window.location.pathname.replace(/\/checkout\/?$/, "")}/checkout/complete`,
        window.location.origin,
      ).toString();
      // The guard after the answer is the point: a form gone meanwhile drops it.
      // react-doctor-disable-next-line react-doctor/async-defer-await -- see above
      // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `round` restarts it, and the rest is read once per start (see the dependency list)
      const result = await startCartPayment({ locale, total, returnUrl });
      if (!current) return;
      setStarted(result);
      payment.setCommitted(result.committed);
      payment.setError(result.error);
      const next = result.nextAction;
      payment.setRedirect(
        next?.type === "redirect" && /^https?:\/\//.test(next.url) ? next.url : null,
      );
    };
    void run();
    return () => {
      current = false;
    };
    // Started once per mount (and per "Try again"): the key restarts it for a new total.
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `payment`'s setters are stable in intent; re-running on every render would start a payment each time
  }, [round]);

  const onEvent = (event: ElementEvent) => {
    if (event.type === "hypha:ready") {
      setLoaded(true);
      payment.setReady(true);
    } else if (event.type === "hypha:payment-confirmed") void payment.place();
    else if (event.type === "hypha:error") {
      payment.setPaying(false);
      payment.setError(event.detail.message);
    }
  };

  if (!started) return <PaymentFormSkeleton />;
  const next = started.nextAction;
  if (next?.type === "client_widget") {
    if (!started.module) {
      return <Text color="secondary">{t("checkout.payment_not_shown")}</Text>;
    }
    // A failure before it's ready (Stripe.js didn't load) shows under the button.
    const waiting = !loaded && !payment.error;
    return (
      <div className="shop-payment-element" data-loading={waiting ? "" : undefined}>
        {waiting && <PaymentFormSkeleton />}
        <HyphaElement
          tag={next.element}
          module={started.module}
          // The summary's button pays (`submit()`), not the element's own.
          props={{ ...next.props, submit_mode: "external" }}
          onEvent={onEvent}
          onElement={payment.setElement}
        />
      </div>
    );
  }
  if (next?.type === "redirect") {
    return <Text color="secondary">{t("checkout.finish_on_provider")}</Text>;
  }
  if (started.committed) return <Text color="secondary">{t("checkout.payment_in")}</Text>;
  return (
    <VStack gap={2}>
      {started.error && <Banner status="error" title={started.error} />}
      <div>
        <Button
          label={t("checkout.try_again")}
          variant="secondary"
          clickAction={() => {
            setStarted(null);
            setRound((r) => r + 1);
          }}
        />
      </div>
    </VStack>
  );
}

/** One of the skeleton's fields: its label, then its input. */
function FieldSkeleton({ index, label }: { index: number; label: string }) {
  return (
    <VStack gap={2}>
      <Skeleton index={index} height={12} width={label} radius={1} />
      <Skeleton index={index} height={44} radius={2} />
    </VStack>
  );
}

/** A card form's outline while it loads: the methods' tabs, then number, expiry and
 * security code, and country, as the provider's form lays them out. */
function PaymentFormSkeleton() {
  const t = useCheckoutT();
  return (
    <output className="shop-payment-skeleton" aria-label={t("checkout.loading_payment")}>
      <VStack gap={4}>
        <Grid columns={3} gap={3}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} index={i} height={64} radius={2} />
          ))}
        </Grid>
        <FieldSkeleton index={3} label="30%" />
        <Grid columns={2} gap={3}>
          <FieldSkeleton index={4} label="45%" />
          <FieldSkeleton index={4} label="55%" />
        </Grid>
        <FieldSkeleton index={5} label="25%" />
      </VStack>
    </output>
  );
}

/**
 * The summary's "Pay" for an online method: submits the payment form (its outcome comes
 * back as the element's events: the order is placed once it's paid, a decline shows
 * here, and the shopper tries again), goes to a redirect method's page, or places the
 * order for money committed already.
 */
export function PayButton({
  ready,
  missing,
  label,
}: {
  /** The cart is ready (details, shipping, lines). */
  ready: boolean;
  missing?: string;
  label: string;
}) {
  const t = useCheckoutT();
  const payment = usePayment();
  const canPay = ready && (payment.ready || payment.redirect !== null || payment.committed);
  const pay = () => {
    payment.setError(null);
    if (payment.redirect) {
      window.location.assign(payment.redirect);
      return;
    }
    if (payment.committed) {
      void payment.place();
      return;
    }
    const element: unknown = payment.element;
    const submit: unknown =
      element && typeof element === "object" ? Reflect.get(element, "submit") : undefined;
    if (typeof submit !== "function") return;
    payment.setPaying(true);
    Reflect.apply(submit, element, []);
  };
  return (
    <VStack gap={2}>
      <Button
        label={payment.paying ? t("checkout.processing") : label}
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={!canPay}
        isLoading={payment.paying}
        clickAction={pay}
      />
      {!ready && missing && <Text type="supporting">{missing}</Text>}
      {ready && !canPay && !payment.error && (
        <Text type="supporting">{t("checkout.enter_payment_details")}</Text>
      )}
      {payment.error && <Banner status="error" title={payment.error} />}
    </VStack>
  );
}
