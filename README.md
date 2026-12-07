# PoolFlow Pro

Swimming Pool Management System (Afghanistan) - SaaS Multi-Tenant Platform

Build a modern, production-ready, multi-tenant Swimming Pool Management System for Afghanistan.

Technical Requirements

Frontend

React + Vite SPA

TypeScript

TailwindCSS

Shadcn/UI

React Query

React Router

PWA Support

Fully responsive

RTL support

Backend

Supabase

PostgreSQL

Supabase Auth

Supabase Storage

Supabase Edge Functions

Row Level Security (RLS)

Hosting Requirements

IMPORTANT:

This application will be deployed on Shared cPanel Hosting.

DO NOT use SSR.

DO NOT use Next.js SSR features.

DO NOT use server-side rendering.

Build as a pure SPA static application.

Must generate static build files that can be uploaded directly to cPanel public_html.

All business logic must be handled through Supabase Edge Functions and PostgreSQL.

Frontend communicates only through Supabase APIs and Edge Functions.

Multi Tenant Architecture

Implement true SaaS multi-tenancy.

Every swimming pool is a tenant.

All data must be isolated.

Every table must include:

tenant_id

Users can only access data belonging to their tenant.

Use PostgreSQL Row Level Security for complete tenant isolation.

User Roles

Super Admin

Platform Owner

Can:

Manage tenants

Create tenants

Suspend tenants

Activate tenants

View platform statistics

View subscription status

Manage plans

Manage language translations

Manage announcements

View system logs

Tenant Admin

Swimming Pool Owner

Can:

Manage employees

Manage customers

Manage packages

Manage memberships

Manage entrance records

Manage exit records

Manage inventory

Manage sales

Manage accounting

Manage discounts

View reports

Manage settings

Receptionist

Can:

Register customers

Assign key codes

Record entrances

Record exits

Sell packages

Check package balance

Shop Keeper

Can:

Manage products

Manage stock

Create sales

Print receipts

View inventory reports

Customer Portal

Customer login via:

Phone number

Member code

Can view:

Active package

Remaining visits

Membership status

Visit history

Purchases

Receipts

Profile

Design Requirements

Use a premium-looking modern admin design.

Style inspiration:

Modern SaaS dashboard

Elegant cards

Clean spacing

Professional charts

Mobile-first

Colors:

Primary Blue

White

Light Gray

Must feel modern and premium but simple for Afghan operators.

Localization

Support:

Dari (Default)

Pashto

English

Requirements:

Full i18n implementation

RTL support for Dari and Pashto

LTR for English

Language switcher

All labels translatable

Customer Management

Customer fields:

Customer ID

Full Name

Father Name

Phone Number

Gender

Birth Date

National ID

Photo

Emergency Contact

Notes

Status

Features:

Search

Filters

Customer profile

Visit history

Purchase history

Reusable Key System

Pool keys are limited resources.

Examples:

A-101

A-102

A-103

Create:

Keys

Fields:

Key Code

Status

Notes

Statuses:

Available

Assigned

Maintenance

Lost

Key Assignment History

Record:

Customer

Key

Assigned At

Returned At

Operator

When a customer exits:

Key becomes available again

Maintain complete history forever.

Entrance & Exit Management

Create visitor tracking.

Fields:

Customer

Key

Entry Time

Exit Time

Duration

Operator

Features:

Quick check-in

Quick check-out

Current visitors

Occupied keys

Available keys

Dashboard widget:

"Currently Inside Pool"

Package System

Support multiple package types.

Single Entry

1 visit

Multi-Use Packages

Examples:

10 Visits

20 Visits

50 Visits

Track:

Total Visits

Remaining Visits

Expiry Date

Each entry automatically consumes one visit.

Create complete usage logs.

Membership System

Support:

Monthly

Quarterly

Semi-Annual

Annual

Track:

Start Date

End Date

Status

Auto-expiry.

Discount Badge System

Examples:

Student

Athlete

VIP

Staff Family

Government Employee

Fields:

Name

Discount Percentage

Apply automatically during sales.

Pool Store (POS)

Inventory system.

Products:

Water

Juice

Snacks

Towels

Swimming Caps

Goggles

Features:

Product Categories

Barcode Support

Inventory Tracking

Low Stock Alerts

POS Sales

Create complete Point of Sale.

Features:

Fast checkout

Customer selection

Discount support

Receipt printing

Multiple payment methods

Payment methods:

Cash

Bank Transfer

Mobile Money

Accounting

Track:

Income:

Package Sales

Membership Sales

Shop Sales

Expenses:

Staff Salaries

Maintenance

Utilities

Other Expenses

Features:

Daily Cash Report

Monthly Report

Profit/Loss

Export PDF

Export Excel

Reports

Create professional reports.

Customer Reports

Most active customers

New customers

VIP customers

Visit Reports

Daily visits

Monthly visits

Peak hours

Package Reports

Active packages

Expiring packages

Membership Reports

Expiring memberships

Inventory Reports

Stock movement

Low stock products

Revenue Reports

Daily revenue

Monthly revenue

Annual revenue

Notifications

In-app notifications.

For:

Expiring memberships

Low stock

Package ending soon

System announcements

Audit Logs

Record every action.

Store:

User

Action

Module

Date

IP

Dashboard Widgets

Tenant Admin Dashboard:

Visitors currently inside

Available keys

Occupied keys

Today's revenue

Today's sales

Active memberships

Low stock products

Super Admin Dashboard:

Total tenants

Active tenants

Revenue

Users

System activity

Shop Dashboard:

Daily sales

Inventory alerts

Top products

Reception Dashboard:

Current visitors

Available keys

Recent check-ins

Security

Implement:

Row Level Security

Tenant Isolation

Permission-based access

Audit Logging

Secure Edge Functions

Session Management

Deliverables

Generate:

Database schema

Supabase migrations

RLS policies

Edge Functions

Authentication

Modern UI

Responsive dashboards

Multi-language support

Seed data

Production-ready structure

The application should be simple enough for swimming pool operators in Afghanistan while remaining scalable as a SaaS platform with multiple tenants and complete separation of tenant data.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://pool-oasis-afg.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/52ed1b28-97df-46ce-8053-485a5c058c6b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
