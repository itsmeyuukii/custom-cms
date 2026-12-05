-- CreateIndex
CREATE INDEX "Block_data_idx" ON "Block" USING GIN ("data" jsonb_path_ops);

-- CreateIndex
CREATE INDEX "Document_data_idx" ON "Document" USING GIN ("data" jsonb_path_ops);
