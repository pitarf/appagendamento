"use client"

import { useEffect } from "react"

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    fbq?: (...args: unknown[]) => void
    dataLayer?: unknown[]
  }
}

export function Analytics() {
  const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  const ads = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID
  const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID
  useEffect(() => {
    if (ga || ads) {
      const script = document.createElement("script")
      script.async = true
      script.src = `https://www.googletagmanager.com/gtag/js?id=${ga || ads}`
      document.head.appendChild(script)
      window.dataLayer = window.dataLayer || []
      window.gtag = (...args: unknown[]) => window.dataLayer?.push(args)
      window.gtag("js", new Date())
      if (ga) window.gtag("config", ga)
      if (ads) window.gtag("config", ads)
    }
    if (pixel) {
      const script = document.createElement("script")
      script.innerHTML = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`
      document.head.appendChild(script)
    }
  }, [ga, ads, pixel])
  return null
}

export function track(event: "sign_up" | "start_trial" | "subscribe") {
  const ads = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID
  const label = process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL
  window.gtag?.("event", event)
  if (ads && label && event === "subscribe") window.gtag?.("event", "conversion", { send_to: `${ads}/${label}` })
  const pixelEvent = event === "sign_up" ? "CompleteRegistration" : event === "subscribe" ? "Subscribe" : "StartTrial"
  window.fbq?.("track", pixelEvent)
}

export function Track({ event }: { event: "sign_up" | "start_trial" | "subscribe" }) {
  useEffect(() => {
    track(event)
  }, [event])
  return null
}
