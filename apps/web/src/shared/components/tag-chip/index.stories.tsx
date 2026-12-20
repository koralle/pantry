import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { styled } from "styled-system/jsx";

import { TagChip, TagDot } from "./";

const meta = {
  argTypes: {
    name: { control: { type: "text" } },
  },
  component: TagChip,
  parameters: { layout: "fullscreen" },
  title: "Components / TagChip",
} satisfies Meta<typeof TagChip>;

export default meta;

type Story = StoryObj<typeof meta>;

const Center = styled("div", {
  base: {
    alignItems: "center",
    display: "flex",
    justifyContent: "center",
    minBlockSize: "[100svb]",
    minInlineSize: "[100svi]",
  },
});

export const Default = {
  name: "既定",
  args: { name: "typescript" },
  render: (args) => (
    <Center>
      <TagChip {...args} />
    </Center>
  ),
} as const satisfies Story;

export const Row = {
  name: "行",
  args: { name: "typescript" },
  render: () => (
    <Center columnGap="1.5">
      <TagChip name="typescript" />
      <TagChip name="react" />
      <TagChip name="design" />
      <TagChip name="あとで読む" />
    </Center>
  ),
} as const satisfies Story;

export const Dots = {
  name: "ドット",
  args: { name: "typescript" },
  render: () => (
    <Center columnGap="2">
      <TagDot />
      <TagChip name="typescript" />
    </Center>
  ),
} as const satisfies Story;
