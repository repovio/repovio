/**
 * SHA-256 of the migrations that were ported from the predecessor. Its databases have already applied them, so neither
 * their names nor their contents may change.
 */
export const predecessorChecksums = {
  '20261227090000_add_notification_digests': 'ba3a3cf62703052c20e82463817627020fcf06779cbc1deab78a8629c07b6d69',
  '20261227100000_add_telegram_channel': '2602a6f6e7f7880c144754eac0e078050424fb4d855b688d5883e3f91de3bdd7',
  '20261227110000_add_runners': '0b242635c1db06021ba03a25bc3ccd567ea91f919e1b4ddf3ed93848293e7f83',
  '20261227120000_add_package_updates': '0ea4364ea355027030790bac9c76fbf6cd9d4c1de63d48fc1b092e8569683be8',
  '20261227130000_add_package_update_notifications': 'fe485b4f7017f2f8abe0ba7d1dfe38624da07e5834fb609e21f87c4be2994fd8',
  '20261227140000_add_pull_request_head_sha': '4415db6a7f6514562e6639a95ddf5e2ceb162f8be9694e4dd0d54c9743ebd1bb',
  '20261227150000_add_update_requests': 'c495efe54297a8643beec915199c872bbbd2b3fe683e6af15f3bf857c233c51a',
  '20261227160000_add_repository_updates_enabled': '9d5718076052ebb38477d6c61f968076ab32069d1c8c1ebb0979ca9cd6fbb79c',
  '20261227170000_add_update_request_notifications': '584fadb2e21d00cce530df016375b3a7049f8dcd5ac16f4bd2cf6d2705743c15',
  '20261227180000_add_ai_repair': '3e5d492434cdf0370dc1a4737ad2bef32e4716d1e885dc72f244a919bde7f954',
  '20261229120000_add_work_items': 'cc6f5358347c4581a32a6a06906e0fc927f923adb7b6c9631562eb76a98899ab',
  '20261229130000_add_work_item_notifications': 'd728df12be89b9dbbf2354bd9d28091d8720c7a618d20e76a35075c3ace7e99d',
  '20261229140000_add_api_tokens': '2c2551f35d1b6b476f13431aab275f47b6a468119af7d8ad64bf5735705335ee',
  '20261229150000_make_runner_tokens_optional': 'b156d3ac90ab04516bcd5bc0ff512270ab6c21a0d5dedf4d72baf94d4c155cd6',
  '20261229160000_add_work_item_tasks': '725a9d253bf2fe157d1b742326df93bc81b96eae01be89377b042b6ff0c0e06f',
  '20261229170000_add_status_labels': '8cda3adccd95208b77cc0628407004a7b3459f9dea4eb9dd9e0db3c5b431c9ec',
  '20261229180000_add_merge_tasks': '40d06ec6c96733e3543313d279c06c4428816b0b581b165d426224f8a27e98b2',
  '20261229190000_add_user_guides': '642119d455677c7db8710100543a4cdf5b852fec9c80368adf3283267ac64d1e',
  '20261229200000_add_prompt_templates': 'a7a23a439b3c4e2350cdffd853ad7ad337bfc95367c2f7d23d16b1e5bd423142',
  '20261229210000_add_coding_agent': 'ff2761da27714e894dc95cfb037b68905823e20ee0926a2404928de4167f53ba',
  '20261229220000_add_agent_tasks': 'ef8da50d857b0c8fa22250135fcf3ef11c6fbb74bdfa56035048b4d948e4823c',
};

/** Migrations up to that point which the predecessor does not have. An upgrade applies them later than their date. */
const missingInPredecessor = new Set([
  '20261106160000_github_app_authentication',
  '20261106180000_add_user_groups',
  '20261107020000_add_oidc_user_avatars',
  '20261108170000_gitlab_oauth_credentials',
  '20261109120000_organization_webhooks',
  '20261109150000_add_workflow_lifecycle',
  '20261109150000_attribute_browser_push_attempt_recipients',
  '20261109160000_preserve_push_attempt_target_identity',
  '20261109170000_retain_legacy_push_target_identity',
  '20261109180000_preserve_live_device_attempt_uniqueness',
]);

/** Select the migrations that a database of predecessor version 1.8.0 has applied. */
export function appliedByPredecessor(names) {
  const last = Object.keys(predecessorChecksums).at(-1);
  return names.filter(
    /** Keep migrations of the predecessor. */ (name) => name <= last && !missingInPredecessor.has(name),
  );
}
