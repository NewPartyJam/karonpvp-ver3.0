import { useEffect, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, api, fmtDate } from '@/lib/api'
import { useMe } from '@/lib/me'
import { REGIONS, REGION_NAMES, type Notice, type Region, type UnlinkInfo } from '@/lib/types'

/**
 * ログイン直後に、MCIDと地域の登録を必須にする。
 * （運営が先に選手を追加している場合でも、本人のMCIDを連携しないと昇格試験などを受けられないため）
 */
export function ProfileGate() {
  const { me, refresh } = useMe()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  if (!me.user) return null
  if (me.banned) return <BannedNotice />
  // サポートへの問い合わせは、MCIDを登録していなくてもできる
  if (!me.needsProfile || pathname === '/support') return null
  return <ProfileDialog onDone={refresh} unlink={me.unlink ?? null} />
}

/** Discordのログインを解除する（なりすまし被害などで、登録を進められない人のための出口） */
async function disconnect() {
  try {
    await api('/api/auth/logout', { method: 'POST' })
  } finally {
    window.location.reload()
  }
}

function ProfileDialog({ onDone, unlink }: { onDone: () => Promise<void>; unlink: UnlinkInfo | null }) {
  const [mcid, setMcid] = useState('')
  const [region, setRegion] = useState<Region | ''>('')
  const [check, setCheck] = useState<'idle' | 'checking' | 'exists' | 'not_found' | 'unknown'>('idle')
  const [error, setError] = useState('')
  const [taken, setTaken] = useState(false)
  const [pending, setPending] = useState(false)
  const [fraud, setFraud] = useState(false)
  const [objecting, setObjecting] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])

  // 運営からの通知（連携解除の理由・異議申し立ての結果）。ログイン直後でも読めるようにする
  const loadNotices = () =>
    api<{ notices: Notice[] }>('/api/notifications')
      .then((r) => setNotices(r.notices.slice(0, 3)))
      .catch(() => {})
  useEffect(() => {
    void loadNotices()
  }, [])

  const verify = async () => {
    if (!mcid.trim()) return
    setCheck('checking')
    try {
      const r = await api<{ result: typeof check; message?: string }>(`/api/verify?mcid=${encodeURIComponent(mcid)}`)
      setCheck(r.result)
      setError(r.result === 'not_found' ? (r.message ?? 'このMCIDは見つかりませんでした') : '')
    } catch {
      setCheck('unknown')
    }
  }

  const submit = async (e: React.SyntheticEvent) => {
    e.preventDefault()
    setPending(true)
    setError('')
    setTaken(false)
    setFraud(false)
    try {
      await api('/api/profile', { body: { mcid, region } })
      toast.success('MCIDと地域を登録しました')
      await onDone()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'mcid_taken') setTaken(true)
      else if (err instanceof ApiError && err.code === 'fraud_blocked') setFraud(true)
      else setError(err instanceof Error ? err.message : '登録に失敗しました')
    } finally {
      setPending(false)
    }
  }

  return (
    // 右上の×で、Discordのログインを解除してランキングに戻れる（外側のタップやEscでは閉じない）
    <Dialog open onOpenChange={(o) => !o && void disconnect()}>
      <DialogContent
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="max-h-[92vh] overflow-y-auto"
      >
        <form onSubmit={(e) => void submit(e)} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>最初に、MCIDと地域を登録してください</DialogTitle>
            <DialogDescription className="leading-relaxed">
              ティア申請・昇格試験には、あなたのMCID（統合版のゲーマータグ）と地域が必要です。すでにティアが登録されている方も、ここで入力してください。
            </DialogDescription>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            ※右上の×を押すと、Discordのログインを解除して、ランキングの画面に戻れます。
          </p>

          {unlink && (
            <div role="status" className="grid gap-1 rounded-md border border-amber-500/60 p-3 text-sm">
              <strong className="text-amber-400">運営がMCIDの連携を解除しました</strong>
              <span>
                理由：{unlink.reason === 'fraud' ? '不正登録' : 'その他'}（MCID: {unlink.mcid}）
              </span>
              {unlink.note && <span className="whitespace-pre-wrap">備考：{unlink.note}</span>}
              {unlink.reason === 'fraud' && (
                <Button type="button" size="sm" variant="outline" className="mt-1 justify-self-start" onClick={() => setObjecting(true)}>
                  異議を申し立てる
                </Button>
              )}
            </div>
          )}
          {notices.length > 0 && (
            <div className="grid gap-2 rounded-md border p-3 text-sm">
              <strong>運営からの通知</strong>
              {notices.map((n) => (
                <div key={n.id}>
                  <p className="font-medium">{n.title}</p>
                  <p className="whitespace-pre-wrap text-muted-foreground">{n.body}</p>
                  <p className="text-xs text-muted-foreground">{fmtDate(n.createdAt)}</p>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="gate-mcid">MCID（統合版のゲーマータグ）</Label>
            <Input
              id="gate-mcid"
              value={mcid}
              maxLength={16}
              autoComplete="off"
              aria-invalid={check === 'not_found'}
              onChange={(e) => {
                setMcid(e.target.value)
                setCheck('idle')
                setError('')
                setTaken(false)
                setFraud(false)
              }}
              onBlur={() => void verify()}
            />
            <p className="text-xs text-muted-foreground" role="status">
              {check === 'checking' && '照合中…'}
              {check === 'exists' && '✓ MCIDを確認できました'}
              {check === 'unknown' && '照合サービスに接続できませんでした。登録後に運営が確認します'}
              {check === 'idle' && '登録したMCIDは、あなたのアカウントに紐づけられます'}
            </p>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">地域</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {REGIONS.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="gate-region" checked={region === r} onChange={() => setRegion(r)} />
                  {r}
                  <span className="text-xs text-muted-foreground">{REGION_NAMES[r]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {taken && (
            <p role="alert" className="rounded-md border border-destructive/60 p-3 text-sm text-destructive">
              このMCIDはすでに他の人に使われています。心当たりがありませんか？{' '}
              <Link to="/support" className="font-bold underline underline-offset-2">
                カスタマーサポート
              </Link>
              にご連絡ください。
            </p>
          )}
          {fraud && (
            <p role="alert" className="rounded-md border border-destructive/60 p-3 text-sm text-destructive">
              このMCIDは、不正登録と判断されたため登録できません。異議がある場合は
              <button type="button" className="mx-0.5 font-bold underline underline-offset-2" onClick={() => setObjecting(true)}>
                こちら
              </button>
              から申し立てできます。
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="submit" disabled={pending || check === 'not_found' || !mcid.trim() || !region}>
              {pending ? '登録中…' : '登録する'}
            </Button>
          </DialogFooter>
        </form>
        <ObjectionDialog
          open={objecting}
          onClose={() => setObjecting(false)}
          onSent={async () => {
            setObjecting(false)
            await loadNotices()
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

/** 不正登録と判断されたMCIDへの異議申し立て（文章は必須、スクリーンショットは任意） */
function ObjectionDialog({ open, onClose, onSent }: { open: boolean; onClose: () => void; onSent: () => Promise<void> }) {
  const [message, setMessage] = useState('')
  const [shot, setShot] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const pick = (f: File | null) => {
    if (f && !['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
      setError('スクリーンショットは png / jpg / webp の画像にしてください')
      return
    }
    if (f && f.size > 5 * 1024 * 1024) {
      setError('スクリーンショットは5MBまでです')
      return
    }
    setError('')
    setShot(f)
  }

  const send = async () => {
    setPending(true)
    setError('')
    try {
      const { id } = await api<{ id: string }>('/api/mcid-objection', { body: { message } })
      if (shot) {
        const res = await fetch(`/api/mcid-objection/screenshot?id=${encodeURIComponent(id)}`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': shot.type, 'X-Upload': '1' },
          body: shot,
        })
        if (!res.ok) toast.error('スクリーンショットを送信できませんでした。文章だけで、異議申し立ては送信されています')
      }
      toast.success('異議申し立てを送信しました')
      setMessage('')
      setShot(null)
      await onSent()
    } catch (e) {
      setError(e instanceof Error ? e.message : '送信に失敗しました')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>異議を申し立てる</DialogTitle>
          <DialogDescription className="leading-relaxed">
            不正登録と判断されたMCIDについて、あなたのものである理由を書いてください。運営が内容を確認し、結果を通知でお知らせします。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="obj-message">異議の内容</Label>
          <Textarea id="obj-message" value={message} rows={5} maxLength={1500} onChange={(e) => setMessage(e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="obj-shot">
            スクリーンショット <span className="text-muted-foreground">（任意・5MBまで）</span>
          </Label>
          <input id="obj-shot" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            キャンセル
          </Button>
          <Button type="button" disabled={pending || !message.trim()} onClick={() => void send()}>
            送信
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BannedNotice() {
  const logout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } finally {
      window.location.reload()
    }
  }
  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>このアカウントは利用できません</DialogTitle>
          <DialogDescription className="leading-relaxed">
            運営によって、このアカウントの利用が停止されています。心当たりがない場合は、Discordで運営にご連絡ください。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => void logout()}>
            ログアウト
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
