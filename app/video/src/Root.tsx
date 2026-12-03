import React from 'react'
import { Composition, Still } from 'remotion'
import { VideoComp, Thumb, calcVideo, VideoProps, ThumbProps } from './Doc'

const demo: VideoProps = { title: 'Preview', total: 4, scenes: [{ at: 0, dur: 4, type: 'card', overlay: 'The Smartest Cat AI' }], voice: [] }
const thumbDemo: ThumbProps = { text: 'The Smartest Cat AI' }

const Doc: React.FC<VideoProps> = (p) => <VideoComp {...p} vertical={false} />
const Short: React.FC<VideoProps> = (p) => <VideoComp {...p} vertical />

// The three templates the engine renders: "doc" (16:9), "short" (9:16) and "thumb" (1280x720 still).
export const Root: React.FC = () => (
  <>
    <Composition id="doc" component={Doc} fps={30} width={1920} height={1080} durationInFrames={120} defaultProps={demo} calculateMetadata={calcVideo} />
    <Composition id="short" component={Short} fps={30} width={1080} height={1920} durationInFrames={120} defaultProps={demo} calculateMetadata={calcVideo} />
    <Still id="thumb" component={Thumb} width={1280} height={720} defaultProps={thumbDemo} />
  </>
)
