# Lurexa Plan Benefits & Purchase Guidance

Status: Authoritative commercial communication guidance for individual plan selection and educator benefits  
Date: 2026-12-02 (Reconciled per Product Owner Decision A1)

## Purpose

A customer should be able to understand what they are buying before completing checkout.

The commercial experience must therefore explain:
1. what the plan is for;
2. who it is for;
3. the principal benefits it provides;
4. what the customer does not receive;
5. how it relates to the other Lurexa products;
6. whether the purchase is an individual subscription, a verified educator benefit, or an organizational contract.

This document describes customer-facing meaning. It does not replace Core entitlement enforcement.

## Individual choices

### Basic — Free

**Purpose:** Let a new learner discover their level and experience Lurexa before purchasing a full product.

**Principal benefits:** CEFR placement diagnostic; 3 level-matched trial modules; 40 AI tutor conversational turns/month; 15 Coach voice minutes/month; standard cloud processing.

**What it is not:** Basic is a trial/entry experience, not full access to Learn, Coach, or Teach, and does not include ElevenLabs premium voice.

### Plus — $9.99/month

Plus is a **single-product purchase**. The customer must explicitly choose one product: Learn Plus, Coach Plus, or Teach Plus.

The checkout flow must never present Plus as though all three products are included.

**ElevenLabs voice reconciliation (PO Decision A1):** Learn Plus and Coach Plus **explicitly include ElevenLabs premium voice for the subscribed Plus product**. Premium voice on Plus is product-scoped and does not unlock ElevenLabs on non-subscribed products.

#### Learn Plus

**What the customer is buying:** Full access to the Lurexa Learn experience at the Plus entitlement level.

**Primary value:** Systematic English development through Lurexa's curriculum and learning experience.

**Principal benefits:** Full Learn product access; expanded Learn practice and assessment capabilities (200 AI turns/month); **ElevenLabs premium voice for Lurexa Learn** (the subscribed Plus product); 1 full offline module where supported; continued learner progress within the Lurexa ecosystem.

**Not included:** Full Coach entitlement; Full Teach entitlement; ElevenLabs premium voice for non-subscribed products (such as Coach); cross-product Learn ↔ Coach Learner Model sync.

#### Coach Plus

**What the customer is buying:** Full access to the Lurexa Coach experience at the Plus entitlement level.

**Primary value:** Focused spoken-English development.

**Principal benefits:** Full Coach product access; expanded voice-practice allowance (120 voice minutes/month); **ElevenLabs premium voice for Lurexa Coach** (the subscribed Plus product); speaking and pronunciation practice focused on intelligibility, fluency, naturalness, and pronunciation refinement.

**Not included:** Full Learn entitlement; Full Teach entitlement; ElevenLabs premium voice for non-subscribed products (such as Learn); cross-product Learn ↔ Coach Learner Model sync.

#### Teach Plus

**What the customer is buying:** Full access to the Lurexa Teach professional-learning experience at the Plus entitlement level.

**Primary value:** Professional growth for educators and future educators.

**Principal benefits:** Full Teach product access; professional-development learning; development of academic knowledge, methodology, planning, assessment, and practice; Teach-specific AI support within assigned capabilities and limits.

**Not included:** Full Learn entitlement; Full Coach consumer subscription entitlement; teaching authorization or educator qualification by subscription alone.

A Teach subscription does not itself create educator qualification or institutional teaching authorization.

## Ultra — $19.99/month

**Current reconciled direction:** Ultra provides full cross-product access (currently Learn + Coach), **ElevenLabs premium voice across all covered products**, and deeper cross-product Learner Model adaptation.

**Primary value:** An integrated cross-product learner experience rather than a single-product subscription.

**Principal benefits:** Full Learn access; full Coach access; **ElevenLabs premium voice across all covered products**; higher voice and AI usage allowances than Basic/Plus (1,000 AI turns/month and 300+ voice minutes/month); low-latency streaming audio capability where enabled; real-time cross-product Learner Model synchronization (Coach ↔ Learn); unlimited offline module downloads; B1/B2 Capstone Project evaluation.

**Important boundary:** Ultra currently covers Learn + Coach; future standalone products are not automatically included unless explicitly added by Core entitlement policy.

## Verified Educator Benefit (`educator.coach_full`)

Verified practicing educators (educators with Core-verified active educator standing, active Teach educator profiles, verified Learn teacher roles, or explicit Core `coach_full` educator grants) receive **`educator.coach_full`**: full Lurexa Coach speaking and pronunciation practice under their existing Lurexa identity without requiring a separate Coach subscription.

**Boundaries:**
- Resolved exclusively by Lurexa Core (`getEducatorBenefitEntitlements` and `authorizeCommercialCapability` for `educator.coach_full`).
- Buying a consumer Teach subscription alone does not confer institutional teaching authorization or educator qualification.
- Consistent with the Learn / Teach boundary, `educator.coach_full` supports the educator's own English speaking development and never grants unauthorized access to student learner-model data.

## Institutional and business access

Campus, institutional, and business access are organizational contracts rather than consumer versions of Basic/Plus/Ultra.

The customer-facing experience should explain the contracted capabilities relevant to the organization, which may include seats and membership management, product bundles, shared quota pools, administration and governance, Insight analytics, SSO/integrations, export, branding, Studio, Learn, Coach, Teach, or other entitled products.

Exact bundles, prices, and Business SKU names must not be invented where the commercial contract has not been approved.

## Account continuity

A Plus purchase or verified educator benefit is attached to the customer's existing Lurexa identity.

Choosing Learn Plus, Coach Plus, or Teach Plus does not create a separate account. A customer can later acquire additional product entitlements without creating another Lurexa identity.

Shared identity and authorized learner-model continuity are ecosystem capabilities; they should not be presented as though buying one Plus product automatically unlocks the other products.

## Purchase-page requirements

Every individual purchase flow should answer these questions before checkout:

**What am I buying?** The exact product and plan must be named.

**Why would I buy it?** Show the product's primary purpose and principal benefits.

**What do I get?** Show the concrete capabilities (including product-scoped ElevenLabs voice on Learn Plus / Coach Plus and cross-product ElevenLabs on Ultra) and applicable quotas.

**What do I not get?** Show the important excluded product entitlements or premium capabilities.

**What happens to my account?** Explain that the purchase uses the same Lurexa identity.

**Can I add another product later?** Explain that additional product entitlements can be acquired without creating another account.

## Architectural rule

Customer-facing benefit descriptions may explain an entitlement, but they must never be the authority that grants it.

The authoritative chain remains:

Identity → commercial source / Core educator verification → Core entitlements → capability/product access → quota enforcement → product experience.

## Reconciliation note

The legacy `SubscriptionTier` and `PlanQuotas` structures remain for compatibility while migration continues. They must not be used to infer that generic `PLUS` means Learn + Coach + Teach. The selected Plus product (`subscribedProduct`) is explicit in the billing contract.
