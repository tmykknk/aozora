import { Annotations, type IAspect, Stack } from 'aws-cdk-lib';
import { CfnTable } from 'aws-cdk-lib/aws-dynamodb';
import type { IConstruct } from 'constructs';

/**
 * コスト逸脱防止用 CDK Aspect
 *
 * 無料枠（月額0円運用）を維持するため、DynamoDB テーブルに GSI（グローバルセカンダリインデックス）
 * または LSI（ローカルセカンダリインデックス）が1つでも定義されていた場合、
 * cdk synth / cdk deploy を強制的に失敗させます。
 */
export class NoDynamoDbIndexesAspect implements IAspect {
  public visit(node: IConstruct): void {
    if (node instanceof CfnTable) {
      const gsi = this.extractEntries(node.globalSecondaryIndexes, node);
      const lsi = this.extractEntries(node.localSecondaryIndexes, node);

      const hasGsi = gsi !== null && gsi.length > 0;
      const hasLsi = lsi !== null && lsi.length > 0;

      if (hasGsi || hasLsi) {
        const errorMsg = `[COST GUARD VIOLATION] DynamoDBテーブル "${node.logicalId}" にセカンダリインデックス（GSI/LSI）が検出されました。このプロジェクトでは追加コスト発生を防ぐため、GSI/LSIの作成は固く禁止されています。期間絞り込み等はソートキー（entryDate#entryId）の begins_with / between を使用してください。`;

        Annotations.of(node).addError(errorMsg);
        throw new Error(errorMsg);
      }
    }
  }

  private extractEntries(val: unknown, scope: IConstruct): unknown[] | null {
    if (val === undefined || val === null) {
      return null;
    }
    const resolved = Stack.of(scope).resolve(val);
    if (Array.isArray(resolved)) {
      return resolved;
    }
    if (typeof resolved === 'object' && resolved !== null) {
      if ('value' in resolved && Array.isArray((resolved as { value: unknown }).value)) {
        return (resolved as { value: unknown[] }).value;
      }
      if ('array' in resolved && Array.isArray((resolved as { array: unknown }).array)) {
        return (resolved as { array: unknown[] }).array;
      }
    }
    return null;
  }
}
